import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { Campaign } from "@/lib/models/Campaign";
import { canReadBook, isBookAccess, type BookAccess } from "@/lib/shared/bookAccess";

export const MAX_BOOKS_PER_USER = 50;
export const MAX_ENTRIES_PER_BOOK = 3000;
export const MAX_BOOK_NAME = 120;
export const MAX_BOOK_DESCRIPTION = 20000;
export const MAX_ENTRY_DESCRIPTION = 50000;

/** Una importación que lleva más tiempo en marcha se da por cortada. */
export const IMPORT_TIMEOUT = 2 * 60 * 1000;

// Devuelve el libro y si el usuario puede leerlo / editarlo. Lo decide siempre el servidor.
export async function loadBook(bookId: string, userId: string | null) {
  if (!mongoose.isValidObjectId(bookId)) return null;
  await connectDB();
  const book = await Book.findById(bookId).lean();
  if (!book) return null;
  const ownerId = book.owner ? String(book.owner) : null;
  const isOwner = !!userId && ownerId === userId;
  const access: BookAccess = isBookAccess(book.visibility) ? book.visibility : "private";
  const canRead = (sharedWithMe: boolean) => canReadBook({ access, ownerId }, { id: userId, sharedWithMe });
  if (!canRead(false)) {
    // Privado y ajeno: solo si su autor lo comparte en una campaña de quien pregunta
    const shared = !!userId && !!ownerId && !!(await Campaign.exists({ members: userId, owner: ownerId, sharedBooks: bookId }));
    if (!canRead(shared)) return null; // 404 en lugar de 403: no se revela que existe
  }
  return { book, canEdit: isOwner };
}
