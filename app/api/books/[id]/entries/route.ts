import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { MAX_BOOK_NAME, loadBook } from "@/lib/server/books/bookAccess";
import { listBookEntries } from "@/lib/server/books/books";
import { createEntry } from "@/lib/server/books/entries";
import { failureResponse } from "@/lib/server/result";
import { ENTRY_KINDS, type EntryKind } from "@/lib/rules/types";

type Ctx = { params: Promise<{ id: string }> };

const isKind = (k: string): k is EntryKind => (ENTRY_KINDS as readonly string[]).includes(k);

// ?kind=spell&q=bola  (q: prefijo del nombre)
export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await sessionOf(req);
  const found = await loadBook(id, session?.id ?? null);
  if (!found) return NextResponse.json({ error: "Libro no encontrado." }, { status: 404 });

  const kind = req.nextUrl.searchParams.get("kind");
  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, MAX_BOOK_NAME);
  const entries = await listBookEntries(id, kind && isKind(kind) ? kind : null, q);
  return NextResponse.json({ entries });
}

// Crea un elemento a partir de los campos de su formulario
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_entry", session.id, 300, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  const result = await createEntry(session.id, id, form);
  if (!result.ok) return failureResponse(result);
  revalidateTag(`book:${id}`, { expire: 0 });
  return NextResponse.json({ id: result.id, key: result.key }, { status: 201 });
}
