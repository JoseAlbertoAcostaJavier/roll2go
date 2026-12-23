import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { loadBook } from "@/lib/server/books/bookAccess";
import { charactersUsing } from "@/lib/server/books/bookUsage";

// Cuántos personajes usan un libro propio, para avisar antes de borrarlo
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  // Recorre todas las fichas
  const limited = await rateLimit("book_usage", session.id, 60, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const found = await loadBook(id, session.id);
  if (!found?.canEdit) return NextResponse.json({ error: "Libro no encontrado." }, { status: 404 });
  return NextResponse.json({ characters: await charactersUsing(id) });
}
