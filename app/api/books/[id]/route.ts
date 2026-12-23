import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { loadBook } from "@/lib/server/books/bookAccess";
import { updateBook } from "@/lib/server/books/books";
import { removeBook } from "@/lib/server/books/bookUsage";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

const notFound = () => NextResponse.json({ error: "Libro no encontrado." }, { status: 404 });

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await sessionOf(req);
  const found = await loadBook(id, session?.id ?? null);
  if (!found) return notFound();
  return NextResponse.json({ book: found.book, canEdit: found.canEdit });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_edit", session.id, 120, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  const result = await updateBook(session.id, id, form);
  if (!result.ok) return failureResponse(result);
  revalidateTag(`book:${id}`, { expire: 0 });
  return NextResponse.json({ ok: true });
}

// Borra el libro con sus entradas o lo archiva, si lo usa algún personaje o si se pide con ?archive=1
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  // Recorre todas las fichas para ver si alguna lo usa
  const limited = await rateLimit("book_delete", session.id, 30, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const found = await loadBook(id, session.id);
  if (!found?.canEdit) return notFound();

  const result = await removeBook(id, { archive: req.nextUrl.searchParams.get("archive") === "1" });
  revalidateTag(`book:${id}`, { expire: 0 });
  return NextResponse.json(result);
}
