import "server-only";
// Qué puede citar un elemento de un libro propio (la dote y el equipo de un trasfondo): lo de ese libro y lo de los
// oficiales. Lo de otro libro propio dejaría de verlo quien use solo este.
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { officialBooksOf } from "@/lib/server/catalog/books";
import { isValidId } from "@/lib/server/ids";
import type { Ref } from "@/lib/rules/types";

/** Los libros oficiales del sistema de `bookId` y él mismo. */
export async function linkableBooks(bookId: string): Promise<string[]> {
  if (!isValidId(bookId)) return [];
  await connectDB();
  const book = await Book.findById(bookId).select("systemId").lean<{ systemId: string }>();
  return book ? [...(await officialBooksOf(book.systemId)).map((b) => b.id), bookId] : [];
}

/** Las que no existen, ya no se ofrecen o son de otro libro. */
export async function unknownRefs(refs: Ref[], bookId: string): Promise<Ref[]> {
  if (!refs.length) return [];
  const books = new Set(await linkableBooks(bookId));
  const allowed = refs.filter((r) => books.has(r.book));
  const found = allowed.length
    ? await BookEntry.find({ $or: allowed.map((r) => ({ book: r.book, key: r.key })), superseded: { $ne: true } }).select("book key").lean<{ book: unknown; key: string }[]>()
    : [];
  const known = new Set(found.map((e) => `${e.book}:${e.key}`));
  return refs.filter((r) => !known.has(`${r.book}:${r.key}`));
}
