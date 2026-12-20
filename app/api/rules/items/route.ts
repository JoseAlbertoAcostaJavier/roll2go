import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { listItemRows, usableBooks } from "@/lib/server/catalog/catalog";

// Objetos de la ventana «Añadir objetos»: ?system=dnd-2024&books=a,b. Se busca y se filtra en el navegador
export async function GET(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const system = sp.get("system") ?? "";
  if (!system) return NextResponse.json({ error: "Falta el sistema." }, { status: 400 });
  const chosenBooks = (sp.get("books") ?? "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 50);
  // El servidor recalcula los libros permitidos: lo que venga ajeno en `books` se ignora
  const books = await usableBooks({ userId: session.id, systemId: system, chosenBooks });
  return NextResponse.json({ items: await listItemRows(books) });
}
