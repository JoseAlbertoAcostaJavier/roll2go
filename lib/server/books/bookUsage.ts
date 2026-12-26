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
import type { Equipment, Ref } from "@/lib/rules/types";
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
  const images = await imagesOf(bookId);
  const book = await Book.findById(bookId).select("imageId").lean<{ imageId?: unknown }>();
  await BookEntry.deleteMany({ book: bookId });
  await Book.deleteOne({ _id: bookId });
  if (book?.imageId) await CampaignImage.deleteOne({ _id: book.imageId });
  await dropImages(images);
  return { ok: true, archived: false, characters, dependents };
}

type WithImages = { portraitId?: unknown; imageId?: unknown };
const imageIds = (entries: WithImages[]) => entries.flatMap((e) => [e.portraitId, e.imageId]).filter(Boolean);
async function imagesOf(bookId: string) {
  const entries = await BookEntry.find({ book: bookId, $or: [{ portraitId: { $exists: true } }, { imageId: { $exists: true } }] })
    .select("portraitId imageId").lean<WithImages[]>();
  return imageIds(entries ?? []);
}
async function dropImages(ids: unknown[]) {
  if (!ids.length) return;
  try {
    await CampaignImage.deleteMany({ _id: { $in: ids } });
  } catch (err) {
    console.error("No se pudieron borrar las imágenes del libro:", err); // solo quedan huérfanas
  }
}

/** Vuelve a ofrecer un libro archivado. false si no es suyo o no lo estaba. */
export async function restoreBook(userId: string, bookId: string): Promise<boolean> {
  if (!isValidId(bookId)) return false;
  await connectDB();
  const res = await Book.updateOne({ _id: bookId, owner: userId, archived: true }, { $set: { archived: false } });
  return res.matchedCount > 0;
}

type Citing = { feat?: Ref | null; equipment?: Equipment } | null;
const citedBy = (d: Citing | undefined): Ref[] => [...(d?.feat ? [d.feat] : []), ...Object.values(d?.equipment ?? {}).flat().flatMap((p) => (p?.ref ? [p.ref] : []))];

/* Claves de una entrada y de todo lo que depende de ella (subclases, legados, rasgos), cuántos personajes la usan y cuántas
   entradas dependen de ella (las de otros libros que cuelgan de ella y las de este que la citan). null si no es de este libro. */
async function usageOf(bookId: string, entryId: string) {
  await connectDB();
  const all = await BookEntry.find({ book: bookId }).select("key parent portraitId imageId data.feat data.equipment")
    .lean<({ _id: unknown; key: string; parent?: { book: unknown; key: string }; data?: Citing } & WithImages)[]>();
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
  // Un trasfondo o una clase del libro que la cita se quedaría sin su dote o sin su equipo
  const citing = all.filter((e) => !keys.includes(e.key) && citedBy(e.data).some((r) => String(r.book) === bookId && keys.includes(r.key))).length;
  const [characters, dependents] = await Promise.all([charactersUsing(bookId, used), dependentsOf(bookId, keys)]);
  return { keys, images: imageIds(all.filter((e) => keys.includes(e.key))), characters, dependents: dependents + citing };
}

/** Lo que pasaría al quitar una entrada, para avisar antes. null si no es de este libro. */
export async function entryUsage(bookId: string, entryId: string): Promise<{ characters: number; dependents: number } | null> {
  const usage = await usageOf(bookId, entryId);
  return usage && { characters: usage.characters, dependents: usage.dependents };
}

/** Quita una entrada con todo lo que depende de ella. null si no es de este libro. */
export async function removeBookEntry(bookId: string, entryId: string): Promise<{ ok: true; superseded: boolean; characters: number; dependents: number } | null> {
  const usage = await usageOf(bookId, entryId);
  if (!usage) return null;
  const { keys, images, characters, dependents } = usage;
  const superseded = characters > 0 || dependents > 0;
  const filter = { book: bookId, key: { $in: keys } };
  if (superseded) await BookEntry.updateMany(filter, { $set: { superseded: true } });
  else {
    await BookEntry.deleteMany(filter);
    await dropImages(images);
  }
  return { ok: true, superseded, characters, dependents };
}
