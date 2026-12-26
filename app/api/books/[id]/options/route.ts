import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { loadBook } from "@/lib/server/books/bookAccess";
import { linkOptions } from "@/lib/server/books/entryOptions";

// Dotes de origen y objetos que puede citar un trasfondo de este libro. Solo para su autor
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  if (!(await loadBook(id, session.id))?.canEdit) return NextResponse.json({ error: "Libro no encontrado." }, { status: 404 });
  return NextResponse.json(await linkOptions(id));
}
