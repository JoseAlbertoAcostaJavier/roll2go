import "server-only";
// Contenido de un libro propio escrito a mano: crear, abrir para editar y guardar. Los datos no llegan montados: los
// convierte aquí el módulo de cada tipo (`ENTRY_FORMS`) a partir de los campos del formulario.
import { isDeepStrictEqual } from "node:util";
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { CampaignImage } from "@/lib/models/CampaignImage";
import { IMPORT_TIMEOUT, MAX_ENTRIES_PER_BOOK } from "@/lib/server/books/bookAccess";
import { entryTextErrors, IMAGE_FIELDS, readEntryImages, readEntryInput, type EntryImages, type ImageField } from "@/lib/server/books/entryInput";
import { unknownRefs } from "@/lib/server/books/entryRefs";
import { storeImage } from "@/lib/server/campaigns/campaignInput";
import { isValidId, newId } from "@/lib/server/ids";
import { fail, invalid, type Result } from "@/lib/server/result";
import { ENTRY_FORMS, isFormKind, type EntryForm, type FormKind } from "@/lib/rules/entries/form";
import { normalizeName, validateEntryData } from "@/lib/rules/schemas";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { EntryData, Ref } from "@/lib/rules/types";
import { hasBookEdition } from "@/lib/shared/bookAccess";

type OwnBook = { systemId: string; edition?: BookEdition; archived?: boolean; importing?: Date };
type EntryDoc = {
  _id: unknown; kind: string; key: string; name: string; nameEs?: string; description?: string; descriptionEs?: string; lore?: string; loreEs?: string;
  data?: unknown; origin?: unknown; superseded?: boolean; updatedAt: Date; portraitId?: unknown; imageId?: unknown;
};

export type EntryForEdit = {
  id: string; key: string; kind: FormKind; name: string; description: string; lore: string; fields: unknown;
  version: number; imported: boolean; edition: BookEdition; images: { portrait: string | null; image: string | null };
};

const NOT_FOUND = fail(404, "No encontrado.");
const BAD_REQUEST = fail(400, "Petición no válida.");
const CONFLICT = fail(409, "Este elemento ha cambiado mientras lo editabas. Recarga la página.");

const IMPORTING = fail(409, "Se está importando contenido en este libro. Espera a que acabe y vuelve a guardar.");

const formOf = (kind: FormKind) => ENTRY_FORMS[kind] as unknown as EntryForm<FormKind, unknown>;
const slug = (name: string) => normalizeName(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 100);

async function ownBook(userId: string, bookId: string): Promise<OwnBook | null> {
  if (!isValidId(bookId)) return null;
  await connectDB();
  return Book.findOne({ _id: bookId, owner: userId }).select("systemId edition archived importing").lean<OwnBook>();
}
// Por qué no se puede escribir en un libro propio, si no se puede
const closed = (book: OwnBook) =>
  !hasBookEdition(book.systemId) ? fail(400, "Solo se puede escribir contenido en los libros de D&D 5.5.")
    : book.archived ? fail(400, "El libro está archivado. Recupéralo para cambiarlo.") : null;
const editionOf = (book: OwnBook): BookEdition => (book.edition === "2014" ? "2014" : "2024");

async function openEntry(bookId: string, entryId: string): Promise<(EntryDoc & { kind: FormKind }) | null> {
  if (!isValidId(entryId)) return null;
  const doc = await BookEntry.findOne({ _id: entryId, book: bookId }).lean<EntryDoc>();
  return doc && !doc.superseded && isFormKind(doc.kind) ? { ...doc, kind: doc.kind } : null;
}
// Datos de la entrada, o null si no valen (las de la API antigua se guardaban sin ellos)
const dataOf = (doc: EntryDoc & { kind: FormKind }): EntryData[FormKind] | null => {
  const valid = validateEntryData(doc.kind, doc.data);
  return valid.ok ? valid.value : null;
};

type ImageIds = Partial<Record<(typeof IMAGE_FIELDS)[ImageField], unknown>>;
async function dropImages(ids: unknown[]) {
  for (const id of ids.filter(Boolean)) {
    try {
      await CampaignImage.deleteOne({ _id: id });
    } catch (err) {
      console.error("No se pudo borrar una imagen:", err); // solo queda huérfana
    }
  }
}
// Guarda las imágenes nuevas en `ids` una a una: si algo falla a medias, quien llama sabe cuáles quitar
async function storeImages({ files }: EntryImages, userId: string, ids: ImageIds) {
  for (const [field, image] of Object.entries(files) as [ImageField, NonNullable<EntryImages["files"][ImageField]>][]) ids[IMAGE_FIELDS[field]] = await storeImage(image, userId);
}

// Error de cada campo que cita algo que no es de este libro ni de los oficiales. Lo que ya citaba (`prev`) se respeta
async function refErrors(kind: FormKind, fields: unknown, prev: unknown, bookId: string, edition: BookEdition): Promise<Record<string, string>> {
  const refsOf = (f: unknown) => (f ? (formOf(kind).refs?.(f, { edition }) ?? []) : []);
  const id = (r: Ref) => `${r.book}:${r.key}`;
  const before = new Set(refsOf(prev).map(([, r]) => id(r)));
  const added = refsOf(fields).filter(([, r]) => !before.has(id(r)));
  const unknown = new Set((await unknownRefs(added.map(([, r]) => r), bookId)).map(id));
  return Object.fromEntries(added.filter(([, r]) => unknown.has(id(r))).map(([field]) => [field, "No es de este libro ni de los oficiales."]));
}

export async function createEntry(userId: string, bookId: string, form: FormData): Promise<Result<{ id: string; key: string }>> {
  const book = await ownBook(userId, bookId);
  if (!book) return fail(404, "Libro no encontrado.");
  const refused = closed(book);
  if (refused) return refused;
  const input = readEntryInput(form);
  if (!input || !isFormKind(input.kind)) return BAD_REQUEST;
  if ((await BookEntry.countDocuments({ book: bookId })) >= MAX_ENTRIES_PER_BOOK)
    return fail(400, `Un libro admite como máximo ${MAX_ENTRIES_PER_BOOK} entradas.`);

  const { kind, name } = input;
  const built = formOf(kind).data(input.fields, null, { edition: editionOf(book) });
  const images = await readEntryImages(form, kind);
  const errors = {
    ...entryTextErrors(input), ...images.errors, ...(built.ok ? await refErrors(kind, input.fields, null, bookId, editionOf(book)) : built.errors),
  };
  if (!built.ok || Object.keys(errors).length) return invalid(errors);

  const identifier = slug(name) || kind;
  // Clave única dentro del libro, con el tipo delante como las importadas: `spell:bola-de-fuego|<id>`. No cambia nunca
  const key = `${kind}:${identifier}|${newId()}`;
  const stored: ImageIds = {};
  try {
    await storeImages(images, userId, stored);
    const entry = await BookEntry.create({
      book: bookId, kind, key, identifier, name,
      // Lo escribe su autor en español: sin esto saldría como «sin traducir»
      nameEs: name, nameLower: normalizeName(name), description: "", descriptionEs: input.description, lore: "", loreEs: input.lore, srd52: false, data: built.data, ...stored,
    });
    return { ok: true, id: String(entry._id), key };
  } catch (err) {
    await dropImages(Object.values(stored));
    console.error("Error al crear un elemento:", err);
    return fail(500, "No se pudo guardar. Inténtalo de nuevo.");
  }
}

/** Campos de un elemento nuevo. */
export const blankFields = (kind: FormKind): unknown => formOf(kind).fields(null, { edition: "2024" });

/** Id de una entrada si su libro es de `userId` y la puede cambiar; si no, `null`. */
export async function editableEntryId(userId: string | null, ref: Ref): Promise<string | null> {
  const book = userId && (await ownBook(userId, ref.book));
  if (!book || closed(book)) return null;
  const doc = await BookEntry.findOne({ book: ref.book, key: ref.key, superseded: { $ne: true } }).select("_id").lean<{ _id: unknown }>();
  return doc && String(doc._id);
}

/** Un elemento propio para su formulario. `null` si no es suyo, ya no se ofrece o su tipo no tiene formulario. */
export async function entryForEdit(userId: string, bookId: string, entryId: string): Promise<EntryForEdit | null> {
  const book = await ownBook(userId, bookId);
  if (!book || closed(book)) return null;
  const doc = await openEntry(bookId, entryId);
  if (!doc) return null;
  const edition = editionOf(book);
  const image = (id: unknown) => (id ? `/api/images/${id}` : null);
  return {
    id: entryId, key: doc.key, kind: doc.kind, ...textsOf(doc), fields: formOf(doc.kind).fields(dataOf(doc), { edition }), version: doc.updatedAt.getTime(),
    imported: !!doc.origin, edition, images: { portrait: image(doc.portraitId), image: image(doc.imageId) },
  };
}

// Lo que enseña el formulario: el español y, si no lo hay, el original
const textsOf = (doc: EntryDoc) => ({ name: doc.nameEs || doc.name, description: doc.descriptionEs || doc.description || "", lore: doc.loreEs || doc.lore || "" });

// Un texto que ha cambiado va al español. Si se vacía, se vacía también el original: si no, volvería a verse el inglés
function textChange(field: "description" | "lore", doc: EntryDoc, value: string): Record<string, string> {
  if (value === textsOf(doc)[field]) return {};
  return { [`${field}Es`]: value, ...(value ? {} : { [field]: "" }) };
}

export async function updateEntry(userId: string, bookId: string, entryId: string, form: FormData): Promise<Result> {
  const book = await ownBook(userId, bookId);
  if (!book) return NOT_FOUND;
  const refused = closed(book);
  if (refused) return refused;
  // La importación ya ha leído lo que hay y lo escribiría encima
  if (book.importing && book.importing.getTime() > Date.now() - IMPORT_TIMEOUT) return IMPORTING;
  const doc = await openEntry(bookId, entryId);
  if (!doc) return NOT_FOUND;
  const input = readEntryInput(form);
  if (!input || input.kind !== doc.kind) return BAD_REQUEST;
  if (input.version !== doc.updatedAt.getTime()) return CONFLICT;

  const edition = editionOf(book);
  const prev = dataOf(doc);
  const built = formOf(doc.kind).data(input.fields, prev, { edition });
  const images = await readEntryImages(form, doc.kind);
  const errors = {
    ...entryTextErrors(input, textsOf(doc)), ...images.errors,
    ...(built.ok ? await refErrors(doc.kind, input.fields, prev && formOf(doc.kind).fields(prev, { edition }), bookId, edition) : built.errors),
  };
  if (!built.ok || Object.keys(errors).length) return invalid(errors);

  const set: Record<string, unknown> = { ...textChange("description", doc, input.description), ...textChange("lore", doc, input.lore) };
  if (input.name !== textsOf(doc).name) {
    set.nameEs = input.name;
    set.nameLower = normalizeName(input.name);
    if (!doc.origin) set.name = input.name;
  }
  if (!isDeepStrictEqual(built.data, doc.data)) set.data = built.data;
  const removed = images.remove.map((f) => IMAGE_FIELDS[f]).filter((f) => doc[f]);
  if (!Object.keys(set).length && !removed.length && !Object.keys(images.files).length) return { ok: true };
  // Una entrada importada queda marcada: al volver a importar no se pisa lo que ha cambiado su dueño
  if (doc.origin) set["origin.edited"] = true;
  const stored: ImageIds = {};
  try {
    await storeImages(images, userId, stored);
    // La fecha viaja en la escritura: otra pestaña u otra importación han podido guardar entre medias
    const res = await BookEntry.updateOne({ _id: entryId, book: bookId, updatedAt: doc.updatedAt }, {
      $set: { ...set, ...stored }, ...(removed.length ? { $unset: Object.fromEntries(removed.map((f) => [f, ""])) } : {}),
    });
    if (!res.matchedCount) {
      await dropImages(Object.values(stored));
      return CONFLICT;
    }
    await dropImages([...(Object.keys(stored) as (keyof ImageIds)[]), ...removed].map((f) => doc[f]));
    return { ok: true };
  } catch (err) {
    await dropImages(Object.values(stored));
    console.error("Error al guardar un elemento:", err);
    return fail(500, "No se pudo guardar. Inténtalo de nuevo.");
  }
}
