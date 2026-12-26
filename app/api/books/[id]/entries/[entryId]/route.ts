import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { loadBook } from "@/lib/server/books/bookAccess";
import { getBookEntry } from "@/lib/server/books/books";
import { updateEntry } from "@/lib/server/books/entries";
import { removeBookEntry } from "@/lib/server/books/bookUsage";
import { isValidId } from "@/lib/server/ids";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string; entryId: string }> };

const notFound = () => NextResponse.json({ error: "No encontrado." }, { status: 404 });

export async function GET(req: NextRequest, { params }: Ctx) {
  const { id, entryId } = await params;
  const session = await sessionOf(req);
  if (!isValidId(entryId)) return notFound();
  const found = await loadBook(id, session?.id ?? null);
  if (!found) return notFound();
  const entry = await getBookEntry(id, entryId);
  if (!entry) return notFound();
  return NextResponse.json({ entry, canEdit: found.canEdit });
}

export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id, entryId } = await params;
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_entry", session.id, 300, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  const result = await updateEntry(session.id, id, entryId, form);
  if (!result.ok) return failureResponse(result);
  revalidateTag(`book:${id}`, { expire: 0 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id, entryId } = await params;
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });
  if (!isValidId(entryId)) return notFound();
  const limited = await rateLimit("book_delete", session.id, 30, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const found = await loadBook(id, session.id);
  if (!found?.canEdit) return notFound();
  const result = await removeBookEntry(id, entryId);
  if (!result) return notFound();
  revalidateTag(`book:${id}`, { expire: 0 });
  return NextResponse.json(result);
}
