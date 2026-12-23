import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { listItemRows } from "@/lib/server/catalog/catalog";
import { loadCharacterBooks } from "@/lib/server/characters/characterAccess";

// Objetos de la ventana «Añadir objetos»: ?character=<id>, con los libros de ese personaje. Se busca y se filtra en el navegador
export async function GET(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const found = await loadCharacterBooks(session.id, req.nextUrl.searchParams.get("character") ?? "");
  if (!found) return NextResponse.json({ error: "Personaje no encontrado." }, { status: 404 });
  return NextResponse.json({ items: await listItemRows(found.books) });
}
