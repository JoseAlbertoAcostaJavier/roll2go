import "server-only";
// Libros propios del usuario y sus entradas. Las rutas comprueban antes con loadBook que el libro existe y si quien
// pide puede editarlo; la entrada (nombre, tipo, texto) ya viene limpia.
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { CampaignImage } from "@/lib/models/CampaignImage";
import { parseBookForm } from "@/lib/server/books/bookInput";
import { storeImage } from "@/lib/server/campaigns/campaignInput";
import { MAX_BOOKS_PER_USER, MAX_ENTRIES_PER_BOOK } from "@/lib/server/books/bookAccess";
import { isValidId, newId } from "@/lib/server/ids";
import { fail, invalid, type Result } from "@/lib/server/result";
import { normalizeName } from "@/lib/rules/schemas";
import { escapeRegex } from "@/lib/utils/utils";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { EntryKind } from "@/lib/rules/types";
import { isBookAccess } from "@/lib/shared/bookAccess";

// Mis libros (de un sistema, si se indica), sin el texto completo
export async function listMyBooks(userId: string, systemId: string | null) {
  await connectDB();
  return Book.find({ owner: userId, ...(systemId ? { systemId } : {}) })
    .select("-description") // el listado no necesita el texto completo
    .sort({ updatedAt: -1 })
    .lean();
}

const dropImage = async (id: unknown) => {
  try {
    await CampaignImage.deleteOne({ _id: id });
  } catch (err) {
    console.error("No se pudo borrar la imagen del libro:", err); // solo queda huérfana
  }
};

// Libro propio nuevo, con licencia propia (lo oficial/SRD nunca se crea por aquí)
export async function createBook(userId: string, form: FormData): Promise<Result<{ id: string }>> {
  await connectDB();
  if ((await Book.countDocuments({ owner: userId })) >= MAX_BOOKS_PER_USER)
    return fail(400, `Has alcanzado el máximo de ${MAX_BOOKS_PER_USER} libros.`);

  const parsed = await parseBookForm(form, { imported: false, hasEntries: false });
  if (Object.keys(parsed.errors).length > 0) return invalid(parsed.errors);

  let imageId: unknown;
  try {
    if (parsed.image) imageId = await storeImage(parsed.image, userId);
    const book = await Book.create({
      ...parsed.value,
      owner: userId,
      language: "es",
      license: { type: "own" },
      ...(imageId ? { imageId } : {}),
    });
    return { ok: true, id: String(book._id) };
  } catch (err) {
    if (imageId) await dropImage(imageId);
    console.error("Error al crear el libro:", err);
    return fail(500, "No se pudo crear el libro. Inténtalo de nuevo.");
  }
}

// Datos de un libro propio para su formulario. null si no es suyo.
export async function bookForEdit(userId: string, bookId: string) {
  if (!isValidId(bookId)) return null;
  await connectDB();
  const b = await Book.findOne({ _id: bookId, owner: userId }).lean();
  if (!b) return null;
  return {
    id: bookId, systemId: b.systemId as string, name: b.name as string, description: (b.description ?? "") as string,
    visibility: isBookAccess(b.visibility) ? b.visibility : ("private" as const),
    edition: (b.edition ?? null) as BookEdition | null,
    imageUrl: b.imageId ? `/api/images/${b.imageId}` : null,
    imported: !!b.imports?.length,
    hasEntries: !!(await BookEntry.exists({ book: bookId })),
  };
}

// Cambia los datos de un libro propio. El sistema no cambia.
export async function updateBook(userId: string, bookId: string, form: FormData): Promise<Result> {
  if (!isValidId(bookId)) return fail(404, "Libro no encontrado.");
  await connectDB();
  const book = await Book.findOne({ _id: bookId, owner: userId })
    .select("systemId edition imageId imports")
    .lean<{ systemId: string; edition?: string; imageId?: unknown; imports?: unknown[] }>();
  if (!book) return fail(404, "Libro no encontrado.");

  const parsed = await parseBookForm(form, {
    systemId: book.systemId,
    imported: !!book.imports?.length,
    hasEntries: !!(await BookEntry.exists({ book: bookId })),
    current: { edition: book.edition },
  });
  if (Object.keys(parsed.errors).length > 0) return invalid(parsed.errors);

  let newImage: unknown;
  try {
    if (parsed.image) newImage = await storeImage(parsed.image, userId);
    const remove = !newImage && parsed.removeImage;
    const res = await Book.updateOne(
      // Si se ha importado algo mientras tanto, no deja de ser privado
      { _id: bookId, owner: userId, ...(parsed.value.visibility === "private" ? {} : { "imports.0": { $exists: false } }) },
      { $set: { ...parsed.value, ...(newImage ? { imageId: newImage } : {}) }, ...(remove ? { $unset: { imageId: "" } } : {}) },
    );
    if (res.matchedCount === 0) {
      if (newImage) await dropImage(newImage);
      return fail(409, "El libro ha cambiado mientras lo editabas. Recarga la página.");
    }
    if (book.imageId && (newImage || remove)) await dropImage(book.imageId);
    return { ok: true };
  } catch (err) {
    if (newImage) await dropImage(newImage);
    console.error("Error al editar el libro:", err);
    return fail(500, "No se pudo guardar el libro. Inténtalo de nuevo.");
  }
}

// Entradas de un libro, sin el texto completo; `q`, prefijo del nombre
export async function listBookEntries(bookId: string, kind: EntryKind | null, q: string) {
  const filter: Record<string, unknown> = { book: bookId };
  const qNorm = normalizeName(q);
  if (kind) filter.kind = kind;
  if (qNorm) filter.nameLower = { $regex: "^" + escapeRegex(qNorm) };
  return BookEntry.find(filter)
    .select("-description") // el listado no necesita el texto completo
    .sort({ kind: 1, nameLower: 1 })
    .limit(500)
    .lean();
}

export async function createBookEntry(
  bookId: string,
  input: { kind: EntryKind; name: string; description: string },
): Promise<Result<{ id: string }>> {
  if ((await BookEntry.countDocuments({ book: bookId })) >= MAX_ENTRIES_PER_BOOK)
    return fail(400, `Un libro admite como máximo ${MAX_ENTRIES_PER_BOOK} entradas.`);

  const { kind, name } = input;
  const entry = await BookEntry.create({
    book: bookId,
    kind,
    name,
    // Clave única dentro del libro, con el tipo delante como las importadas: `spell:bola-de-fuego|<id>`
    key: `${kind}:${normalizeName(name).replace(/\s+/g, "-")}|${newId()}`,
    nameLower: normalizeName(name),
    description: input.description,
    data: {}, // fase 2: aquí irá la validación por tipo
  });
  return { ok: true, id: String(entry._id) };
}

// Una entrada completa del libro, o null si el id no es válido o no es de este libro
export async function getBookEntry(bookId: string, entryId: string) {
  if (!isValidId(entryId)) return null;
  return BookEntry.findOne({ _id: entryId, book: bookId }).lean();
}

// Cambia el nombre y/o el texto de una entrada. false si no es de este libro.
export async function updateBookEntry(bookId: string, entryId: string, update: { name?: string; description?: string }) {
  const set: Record<string, unknown> = {};
  if (update.name !== undefined) {
    set.name = update.name;
    set.nameLower = normalizeName(update.name);
  }
  if (update.description !== undefined) set.description = update.description;
  // Una entrada importada queda marcada: al volver a importar no se pisa lo que ha cambiado su dueño
  const imported = await BookEntry.updateOne({ _id: entryId, book: bookId, origin: { $exists: true } }, { $set: { ...set, "origin.edited": true } });
  if (imported.matchedCount > 0) return true;
  const res = await BookEntry.updateOne({ _id: entryId, book: bookId }, { $set: set });
  return res.matchedCount > 0;
}
