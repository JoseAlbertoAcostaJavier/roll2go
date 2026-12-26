import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { loadBook } from "@/lib/server/books/bookAccess";
import { entryUsage } from "@/lib/server/books/bookUsage";

const notFound = () => NextResponse.json({ error: "No encontrado." }, { status: 404 });

// Cuántos personajes usan un elemento de un libro propio, para avisar antes de borrarlo
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string; entryId: string }> }) {
  const { id, entryId } = await params;
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  // Recorre todas las fichas
  const limited = await rateLimit("book_usage", session.id, 60, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const found = await loadBook(id, session.id);
  const usage = found?.canEdit ? await entryUsage(id, entryId) : null;
  return usage ? NextResponse.json(usage) : notFound();
}
