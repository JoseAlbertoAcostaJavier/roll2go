import "server-only";
// Borrar un libro propio o una de sus entradas. Lo que usa algún personaje no se borra: deja de ofrecerse, y las fichas lo
// siguen leyendo. Las rutas comprueban antes que quien lo pide es el dueño (loadBook).
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { Campaign } from "@/lib/models/Campaign";
import { CampaignImage } from "@/lib/models/CampaignImage";
import { Character } from "@/lib/models/Character";
import { isValidId } from "@/lib/server/ids";
import { sheetRefs } from "@/lib/rules/dnd2024/creation/booksUsed";

/** Cuántos personajes (de cualquier usuario) usan el libro o, con `keys`, alguna de esas entradas. */
export async function charactersUsing(bookId: string, keys?: string[]): Promise<number> {
  await connectDB();
  const wanted = keys && new Set(keys);
  let count = 0;
  // De una en una: las referencias están repartidas por la hoja y no hay índice que las cubra
  for await (const c of Character.find({}).select("sheet").lean<{ sheet?: unknown }[]>().cursor()) {
    if (sheetRefs(c.sheet).some((r) => r.book === bookId && (!wanted || wanted.has(r.key)))) count++;
  }
  return count;
}

/** Cuántas entradas de otros libros cuelgan de este (la subclase de una clase suya) o, con `keys`, de esas entradas. */
export async function dependentsOf(bookId: string, keys?: string[]): Promise<number> {
  await connectDB();
  return BookEntry.countDocuments({ "parent.book": bookId, ...(keys ? { "parent.key": { $in: keys } } : {}), book: { $ne: bookId } });
}

/* Borra el libro o, si lo usa algún personaje o depende de él otro libro, lo archiva. Primero deja de ofrecerse y después se cuenta: así nadie empieza a
   usarlo entre medias. `archive`: a su autor se le dijo que se archivaría, y se cumple aunque ya no lo use nadie. */
export async function removeBook(bookId: string, { archive = false } = {}): Promise<{ ok: true; archived: boolean; characters: number; dependents: number }> {
  await connectDB();
  await Book.updateOne({ _id: bookId }, { $set: { archived: true } });
  await Campaign.updateMany({ $or: [{ sharedBooks: bookId }, { allowedBooks: bookId }] }, { $pull: { sharedBooks: bookId, allowedBooks: bookId } });
  const [characters, dependents] = await Promise.all([charactersUsing(bookId), dependentsOf(bookId)]);
  if (archive || characters > 0 || dependents > 0) return { ok: true, archived: true, characters, dependents };
  const book = await Book.findById(bookId).select("imageId").lean<{ imageId?: unknown }>();
  await BookEntry.deleteMany({ book: bookId });
  await Book.deleteOne({ _id: bookId });
  if (book?.imageId) await CampaignImage.deleteOne({ _id: book.imageId });
  return { ok: true, archived: false, characters, dependents };
}

/** Vuelve a ofrecer un libro archivado. false si no es suyo o no lo estaba. */
export async function restoreBook(userId: string, bookId: string): Promise<boolean> {
  if (!isValidId(bookId)) return false;
  await connectDB();
  const res = await Book.updateOne({ _id: bookId, owner: userId, archived: true }, { $set: { archived: false } });
  return res.matchedCount > 0;
}

/** Quita una entrada con todo lo que depende de ella (subclases, legados, rasgos). null si no es de este libro. */
export async function removeBookEntry(bookId: string, entryId: string): Promise<{ ok: true; superseded: boolean; characters: number; dependents: number } | null> {
  await connectDB();
  const all = await BookEntry.find({ book: bookId }).select("key parent").lean<{ _id: unknown; key: string; parent?: { book: unknown; key: string } }[]>();
  const entry = all.find((e) => String(e._id) === entryId);
  if (!entry) return null;

  const keys = [entry.key];
  for (const key of keys) {
    // `keys` crece mientras se recorre: así se llega también a los nietos
    for (const e of all) if (e.parent?.key === key && String(e.parent.book) === bookId && !keys.includes(e.key)) keys.push(e.key);
  }
  // Quien usa la clase usa también sus rasgos, aunque la hoja no los nombre: cuentan los antecesores
  const used = [...keys];
  const parentOf = (key: string) => all.find((e) => e.key === key && String(e.parent?.book) === bookId)?.parent?.key;
  for (let up = parentOf(entry.key); up && !used.includes(up); up = parentOf(up)) used.push(up);
  const [characters, dependents] = await Promise.all([charactersUsing(bookId, used), dependentsOf(bookId, keys)]);
  const superseded = characters > 0 || dependents > 0;
  const filter = { book: bookId, key: { $in: keys } };
  if (superseded) await BookEntry.updateMany(filter, { $set: { superseded: true } });
  else await BookEntry.deleteMany(filter);
  return { ok: true, superseded, characters, dependents };
}
