import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { booksByIds } from "@/lib/server/catalog/books";
import { loadCharacterBooks } from "@/lib/server/characters/characterAccess";
import { NotFoundError, resolveRef, usableBooks } from "@/lib/server/catalog/catalog";
import { spellClassNames } from "@/lib/rules/dnd2024/spells/spellText";
import type { SpellData } from "@/lib/rules/types";

type Ctx = { params: Promise<{ bookId: string; key: string }> };

// Las claves llevan ":" y "|". Next entrega el parámetro ya decodificado; si llegara codificado (sin ":"), se decodifica
function decodeKey(raw: string): string | null {
  if (raw.includes(":") || !raw.includes("%")) return raw;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

const notFound = () => NextResponse.json({ error: "Entrada no encontrada." }, { status: 404 });

export async function GET(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  const { bookId, key: rawKey } = await params;
  const key = decodeKey(rawKey);
  // El compendio es público: sin sesión se puede leer la ficha de un conjuro de los libros oficiales, con límite por IP
  if (!session) {
    if (!key?.startsWith("spell:")) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
    const limited = await rateLimit("rules_read_public", getClientIp(req), 300, 3600);
    if (!limited.ok) return tooManyRequests(limited.retryAfter);
  }
  if (!key) return notFound();
  const [book] = await booksByIds([bookId]);
  if (!book) return notFound();

  try {
    // Desde una ficha, los libros de ese personaje (con los del director de su campaña); si no, los del usuario
    const character = req.nextUrl.searchParams.get("character");
    const books = character
      ? ((session && (await loadCharacterBooks(session.id, character)))?.books ?? [])
      : await usableBooks({
        userId: session?.id ?? null,
        systemId: book.systemId,
        campaignId: req.nextUrl.searchParams.get("campaign") || undefined,
      });
    const entry = await resolveRef({ book: bookId, key }, books);
    if (!entry) return notFound();
    // Un conjuro lleva también sus clases en español (la ficha del conjuro, en el cliente, no carga `es.json`)
    if (!key.startsWith("spell:")) return NextResponse.json({ entry });
    return NextResponse.json({ entry, classNames: spellClassNames((entry.data as SpellData | null)?.classes ?? []) });
  } catch (e) {
    if (e instanceof NotFoundError) return notFound();
    throw e;
  }
}
