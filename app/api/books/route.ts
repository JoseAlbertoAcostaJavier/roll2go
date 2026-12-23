import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { createBook, listMyBooks } from "@/lib/server/books/books";
import { failureResponse } from "@/lib/server/result";

// Mis libros (opcional ?systemId=dnd-5)
export async function GET(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  const books = await listMyBooks(session.id, req.nextUrl.searchParams.get("systemId"));
  return NextResponse.json({ books });
}

export async function POST(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_create", session.id, 20, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  const result = await createBook(session.id, form);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ id: result.id }, { status: 201 });
}
