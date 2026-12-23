import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { restoreBook } from "@/lib/server/books/bookUsage";

// Vuelve a ofrecer un libro propio archivado
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  if (!(await restoreBook(session.id, id))) return NextResponse.json({ error: "Libro no encontrado." }, { status: 404 });
  revalidateTag(`book:${id}`, { expire: 0 });
  return NextResponse.json({ ok: true });
}
