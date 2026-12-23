import "server-only";
// Importa archivos de 5etools en libros propios. El servidor convierte siempre él mismo el archivo, tanto al analizarlo como al
// guardarlo, y solo escribe en el libro de destino.
import { revalidateTag } from "next/cache";
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { ImportSource } from "@/lib/models/ImportBase";
import { withHomebrew, type Homebrew } from "@/lib/rules/import/homebrew";
import { convertBrew, type BrewEntry, type ConvertedBrew } from "@/lib/rules/import/brew";
import { BASE_PROPS, propItems } from "@/lib/rules/import/bases";
import { checkCopyBudget } from "@/lib/rules/import/limits";
import { foreignKeys, hasLinks, linkEntry } from "@/lib/rules/import/links";
import { normalizeName } from "@/lib/rules/schemas";
import { entryHash, planUserImport, type StoredEntry } from "@/lib/rules/import/userPlan";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { ClassData } from "@/lib/rules/types";
import { MAX_BOOK_NAME, MAX_BOOKS_PER_USER, MAX_ENTRIES_PER_BOOK } from "@/lib/server/books/bookAccess";
import { loadBases } from "@/lib/server/books/importBases";
import { readBrewFile } from "@/lib/server/books/importInput";
import { IMPORT_SYSTEM, linkTargets } from "@/lib/server/books/importLinks";
import { isValidId } from "@/lib/server/ids";
import { listCollection, loadDependencies, openBrew, type OpenedBrew } from "@/lib/server/books/collection";
import { fail, invalid, type Result } from "@/lib/server/result";
import { isBookAccess } from "@/lib/shared/bookAccess";
import { ALREADY_HERE, type ImportCollection, type ImportPreview } from "@/lib/shared/bookImport";
import { cleanText } from "@/lib/utils/utils";

/** De dónde sale lo importado: una por fuente, guardadas en `Book.imports`. */
export type BookImport = {
  source: string; name: string; authors: string[]; url: string; fileName: string; date: Date;
  /** Unidades que se dejaron sin marcar. */
  skipped: string[];
  /** false = la importación se quedó a medias. */
  complete: boolean;
  /** Si salió de la colección, cuál es y de qué fecha (en segundos). */
  path?: string; updatedAt?: number | null;
};
type TargetDoc = { _id: unknown; name: string; edition?: BookEdition; visibility?: string; imports?: BookImport[]; importing?: Date };

const NOT_FOUND = fail(404, "Libro no encontrado.");
const UNREADABLE = fail(400, "No se ha podido leer este archivo.");
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const targetFilter = (userId: string) => ({ owner: userId, systemId: IMPORT_SYSTEM, archived: { $ne: true } });

type Prepared = { fileName: string; hash: string; from: { path?: string; updatedAt?: number | null }; converted: ConvertedBrew; target: TargetDoc | null; stored: StoredEntry[] };

const joinBrews = (brews: Homebrew[]): Homebrew =>
  Object.fromEntries(BASE_PROPS.map((prop) => [prop, brews.flatMap((b) => propItems(b, prop))]));

// Lo común de analizar y guardar: el archivo convertido, el libro elegido y lo que ya tiene
async function prepare(userId: string, form: FormData): Promise<Result<Prepared>> {
  const path = text(form.get("path"));
  const input: Result<{ brew: Homebrew; fileName: string } & Partial<OpenedBrew>> = path ? await openBrew(path) : await readBrewFile(form);
  if (!input.ok) return input;
  const hash = input.hash ?? "";
  const from = path ? { path, updatedAt: input.updatedAt ?? null } : {};
  const bookId = text(form.get("bookId"));
  await connectDB();
  const target = bookId && isValidId(bookId)
    ? await Book.findOne({ _id: bookId, ...targetFilter(userId) }).select("name edition visibility imports importing").lean<TargetDoc>()
    : null;
  if (bookId && !target) return NOT_FOUND;

  let converted: ConvertedBrew;
  try {
    // Los archivos de los que depende solo sirven de base para sus copias, como los oficiales
    const others = await loadDependencies(input.brew);
    const all = joinBrews([input.brew, ...others]);
    const bases = await loadBases(all);
    const problem = checkCopyBudget(all, bases);
    if (problem) return fail(400, problem);
    converted = convertBrew(input.brew, others.reduce(withHomebrew, bases));
  } catch (err) {
    console.error("Error al convertir un archivo de 5etools:", err);
    return UNREADABLE;
  }
  if (!converted.units.length && !converted.problems.length) return fail(400, "Este archivo no trae nada que Roll2Go pueda importar.");
  if (target?.edition && converted.edition && target.edition !== converted.edition)
    return fail(400, `El archivo es de las reglas de ${converted.edition} y ese libro es de las de ${target.edition}. Elige otro libro o crea uno nuevo.`);
  const docs = target
    ? (await BookEntry.find({ book: String(target._id) }).select("key superseded parent.key origin").lean()) as unknown as { key: string; superseded?: boolean; parent?: { key: string }; origin?: StoredEntry["origin"] }[]
    : [];
  const stored = docs.map((d) => ({ key: d.key, superseded: !!d.superseded, parent: d.parent?.key ?? null, ...(d.origin ? { origin: d.origin } : {}) }));
  return { ok: true, fileName: input.fileName, hash, from, converted, target, stored };
}

// La lista de conjuros de una clase nombra versiones que pueden no existir, y esas se descartan: no cuentan como que faltan
const withoutLists = (e: BrewEntry): BrewEntry => (e.kind === "class" ? { ...e, data: { ...(e.data as ClassData), extraSpells: undefined } as ClassData } : e);

/** Qué pasaría al importar un archivo (`file`) o un libro de la colección (`path`) en un libro (`bookId`, vacío si es nuevo). No guarda nada. */
export async function analyzeImport(userId: string, form: FormData): Promise<Result<{ preview: ImportPreview }>> {
  const prepared = await prepare(userId, form);
  if (!prepared.ok) return prepared;
  const { fileName, hash, converted, target, stored } = prepared;
  const entries = [...converted.entries.values()];
  const inBook = new Set(stored.map((s) => s.key));
  const unitKeys = converted.units.map((u) => u.key);

  const [books, officialBooks, official, links] = await Promise.all([
    Book.find({ ...targetFilter(userId) }).select("name edition visibility").sort({ name: 1 }).lean() as unknown as Promise<TargetDoc[]>,
    Book.find({ owner: null, systemId: IMPORT_SYSTEM }).select("_id").lean() as unknown as Promise<{ _id: unknown }[]>,
    ImportSource.findOne({ id: { $in: converted.sources.map((s) => s.id.toLowerCase()) } }).select("name").lean<{ name: string }>(),
    linkTargets(userId, target ? String(target._id) : null, entries, inBook),
  ]);
  const already = new Set(((await BookEntry.find({ book: { $in: officialBooks.map((b) => b._id) }, key: { $in: unitKeys }, superseded: { $ne: true } })
    .select("key").lean()) as unknown as { key: string }[]).map((d) => d.key));
  const { states, reasons } = planUserImport({ converted, stored, available: (k) => links.parents.has(k), selected: null, useNew: new Set() });
  const sources = new Set(converted.sources.map((s) => s.id.toLowerCase()));
  const skipped = new Set((target?.imports ?? []).filter((i) => sources.has(i.source.toLowerCase())).flatMap((i) => i.skipped ?? []));
  const checkedAlone = (u: { key: string }) => states.get(u.key) !== "blocked" && !(already.has(u.key) && !inBook.has(u.key)) && !skipped.has(u.key);
  const needsParent = (requires: string | null) => !!requires && converted.entries.has(requires) && !inBook.has(requires) && !links.parents.has(requires);
  const known = new Set([...inBook, ...converted.entries.keys()]);

  return {
    ok: true,
    preview: {
      fileName, hash, sources: converted.sources, edition: converted.edition, problems: converted.problems, ignored: converted.ignored,
      books: books.map((b) => ({ id: String(b._id), name: b.name, edition: b.edition ?? null, visibility: isBookAccess(b.visibility) ? b.visibility : "private" })),
      officialSource: official?.name ?? null,
      units: converted.units.map((u) => {
        const state = states.get(u.key)!;
        const here = already.has(u.key) && !inBook.has(u.key);
        const reason = reasons.get(u.key);
        return {
          ...u, state, needsParent: needsParent(u.requires), checked: checkedAlone(u) && (!needsParent(u.requires) || checkedAlone({ key: u.requires! })),
          notes: here ? [...u.notes, ALREADY_HERE] : u.notes, ...(reason ? { reason } : {}),
        };
      }).sort((a, b) => a.name.localeCompare(b.name, "es")),
      missing: foreignKeys(entries.map(withoutLists), known).filter((k) => !links.refs.has(k)).length,
    },
  };
}

/** La colección de 5etools, con lo que el usuario ya tiene en sus libros y lo que Roll2Go trae por defecto. */
export async function importCollection(userId: string): Promise<ImportCollection> {
  await connectDB();
  const [collection, own, defaults] = await Promise.all([
    listCollection(),
    Book.find(targetFilter(userId)).select("imports").lean() as unknown as Promise<{ imports?: BookImport[] }[]>,
    Book.find({ owner: null, systemId: IMPORT_SYSTEM }).select("key").lean() as unknown as Promise<{ key?: string }[]>,
  ]);
  const mine = new Set(own.flatMap((b) => (b.imports ?? []).map((i) => i.path)));
  const here = new Set(defaults.map((b) => `official:${b.key ?? ""}`.toLowerCase()));
  const paths = collection.items.map((i) => i.path);
  return { ...collection, mine: paths.filter((p) => mine.has(p)), here: paths.filter((p) => here.has(p.toLowerCase())) };
}

const BATCH = 500;
// Pasado este tiempo, una importación que no ha terminado se da por cortada
const IMPORT_TIMEOUT = 2 * 60 * 1000;
const MAX_AUTHORS = 20;
const BUSY = fail(409, "Ya hay una importación en marcha en este libro.");

function keyList(v: FormDataEntryValue | null): Set<string> {
  try {
    const list: unknown = JSON.parse(text(v) || "[]");
    return new Set(Array.isArray(list) ? list.filter((k): k is string => typeof k === "string") : []);
  } catch {
    return new Set();
  }
}

const webUrl = (url: string) => (/^https?:\/\//i.test(url) && url.length <= 500 ? url : "");
const oneLine = (s: string, max: number) => cleanText(s).replace(/\s+/g, " ").trim().slice(0, max);

/**
 * Importa lo marcado (`selected`) en un libro propio (`bookId`) o en uno nuevo (`name`, `edition`). En las unidades de `useNew`,
 * lo que llega sustituye a lo que el usuario había editado. Si se corta, el libro queda privado y marcado como incompleto, y
 * repetir la importación la termina.
 */
export async function saveImport(userId: string, form: FormData): Promise<Result<{ id: string; written: number; replaced: number }>> {
  const prepared = await prepare(userId, form);
  if (!prepared.ok) return prepared;
  const { fileName, hash, from, converted, stored } = prepared;
  if (hash !== text(form.get("hash"))) return fail(409, "Este libro ha cambiado desde que lo revisaste: revísalo otra vez.");
  const units = new Set(converted.units.map((u) => u.key));
  const selected = new Set([...keyList(form.get("selected"))].filter((k) => units.has(k)));
  if (!selected.size) return fail(400, "Marca al menos una cosa para importar.");

  const now = new Date();
  const importsOf = (skipped: string[], complete: boolean): BookImport[] => converted.sources.map((s) => ({
    source: s.id, name: oneLine(s.name, MAX_BOOK_NAME), authors: s.authors.slice(0, MAX_AUTHORS).map((a) => oneLine(a, 100)), url: webUrl(s.url),
    fileName, date: now, skipped: skipped.filter((k) => converted.entries.get(k)?.source === s.id), complete, ...from,
  }));

  let target = prepared.target;
  const edition = text(form.get("edition"));
  if (!target?.edition && edition !== "2024" && edition !== "2014") return invalid({ edition: "Elige para qué reglas es el libro." });
  const first = importsOf([], false)[0];
  const name = cleanText(text(form.get("name"))).replace(/\s+/g, " ").trim() || first.name;
  if (!target) {
    if (!name || name.length > MAX_BOOK_NAME) return invalid({ name: `Escribe un nombre de ${MAX_BOOK_NAME} caracteres como máximo.` });
    // Si crear este mismo libro se quedó a medias, se sigue con él en vez de hacer otro
    target = await Book.findOne({ ...targetFilter(userId), name, imports: { $elemMatch: { source: first.source, complete: false } } })
      .select("name edition visibility imports importing").lean<TargetDoc>();
    if (target) {
      const again = new FormData();
      for (const [k, v] of form.entries()) again.append(k, v);
      again.set("bookId", String(target._id));
      return saveImport(userId, again);
    }
    if ((await Book.countDocuments({ owner: userId })) >= MAX_BOOKS_PER_USER)
      return fail(400, `Has alcanzado el máximo de ${MAX_BOOKS_PER_USER} libros.`);
  }

  const inBook = new Set(stored.map((s) => s.key));
  const entries = [...converted.entries.values()];
  // Primero, qué se puede importar (con las clases y especies de otros libros); después se enlaza solo lo que se va a guardar
  const bookId = target ? String(target._id) : null;
  const { parents } = await linkTargets(userId, bookId, entries.filter((e) => e.parent).map((e) => ({ ...e, data: {} as BrewEntry["data"] })), inBook);
  const plan = planUserImport({ converted, stored, available: (k) => parents.has(k), selected, useNew: keyList(form.get("useNew")) });
  const added = plan.write.filter((e) => !inBook.has(e.key)).length;
  if (stored.length + added > MAX_ENTRIES_PER_BOOK) return fail(400, `Un libro admite como máximo ${MAX_ENTRIES_PER_BOOK} entradas.`);
  const own = new Set([...inBook, ...plan.write.map((e) => e.key)]);
  const relink = plan.relink.filter(hasLinks);
  const targets = await linkTargets(userId, bookId, [...plan.write, ...relink], own);

  const ours = new Set(converted.sources.map((s) => s.id.toLowerCase()));
  const others = (target?.imports ?? []).filter((i) => !ours.has(String(i.source).toLowerCase()));
  let id: string;
  if (target) {
    id = String(target._id);
    const started = await Book.updateOne(
      { _id: id, owner: userId, $or: [{ importing: null }, { importing: { $lt: new Date(now.getTime() - IMPORT_TIMEOUT) } }] },
      { $set: { importing: now, visibility: "private", imports: [...others, ...importsOf(plan.skipped, false)], ...(target.edition ? {} : { edition }) } },
    );
    if (!started.matchedCount) return BUSY;
  } else {
    const book = await Book.create({
      owner: userId, systemId: IMPORT_SYSTEM, name, edition, visibility: "private", language: "en", importing: now, imports: importsOf(plan.skipped, false),
      license: { type: "own", attribution: first.authors.join(", ").slice(0, 1000), sourceUrl: first.url },
    });
    id = String(book._id);
  }

  try {
    for (let i = 0; i < plan.write.length; i += BATCH) {
      await BookEntry.bulkWrite(plan.write.slice(i, i + BATCH).map((e) => {
        const { data, parent } = linkEntry(e, { bookId: id, own, ...targets });
        return { updateOne: {
          filter: { book: id, key: e.key },
          update: {
            $set: {
              kind: e.kind, identifier: e.identifier, name: e.name, nameEs: "", nameLower: normalizeName(e.name), description: e.description,
              descriptionEs: "", lore: e.lore ?? "", srd52: e.srd52, page: e.page, data, origin: { source: e.source, hash: entryHash(e) },
              ...(parent ? { parent } : {}),
            },
            $unset: { superseded: 1, foundry: 1, ...(parent ? {} : { parent: 1 }) },
          },
          upsert: true,
        } };
      }));
    }
    for (let i = 0; i < relink.length; i += BATCH) {
      await BookEntry.bulkWrite(relink.slice(i, i + BATCH).map((e) => {
        const { data, parent } = linkEntry(e, { bookId: id, own, ...targets });
        // Si ahora colgaría de otra clase o especie se deja como está: puede haber personajes que la usen con la suya
        const same = parent ? { "parent.book": parent.book, "parent.key": parent.key } : {};
        return { updateOne: { filter: { book: id, key: e.key, "origin.edited": { $ne: true }, ...same }, update: { $set: { data } } } };
      }));
    }
    if (plan.replace.length)
      await BookEntry.updateMany({ book: id, key: { $in: plan.replace } }, { $set: { superseded: true, "origin.replaced": true } });
    if (plan.restore.length)
      await BookEntry.updateMany({ book: id, key: { $in: plan.restore } }, { $unset: { superseded: 1, "origin.replaced": 1 } });
    await Book.updateOne({ _id: id, owner: userId }, { $set: { imports: [...others, ...importsOf(plan.skipped, true)] }, $unset: { importing: "" } });
    return { ok: true, id, written: plan.write.length, replaced: plan.replace.length };
  } catch (err) {
    console.error("Error al guardar una importación:", err);
    try {
      await Book.updateOne({ _id: id, owner: userId }, { $unset: { importing: "" } });
    } catch {
      // Si tampoco se puede, caduca solo
    }
    return fail(500, "La importación se ha quedado a medias. Vuelve a importar el mismo archivo para completarla.");
  } finally {
    revalidateTag(`book:${id}`, { expire: 0 });
  }
}
