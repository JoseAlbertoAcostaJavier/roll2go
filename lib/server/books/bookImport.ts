import "server-only";
// Importa archivos de 5etools en libros propios. El servidor convierte siempre él mismo el archivo, tanto al analizarlo como al
// guardarlo, y solo escribe en el libro de destino.
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { ImportSource } from "@/lib/models/ImportBase";
import { convertBrew, type BrewEntry, type ConvertedBrew } from "@/lib/rules/import/brew";
import { checkCopyBudget } from "@/lib/rules/import/limits";
import { foreignKeys } from "@/lib/rules/import/links";
import { planUserImport, type StoredEntry } from "@/lib/rules/import/userPlan";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { ClassData } from "@/lib/rules/types";
import { loadBases } from "@/lib/server/books/importBases";
import { readBrewFile } from "@/lib/server/books/importInput";
import { IMPORT_SYSTEM, linkTargets } from "@/lib/server/books/importLinks";
import { isValidId } from "@/lib/server/ids";
import { fail, type Result } from "@/lib/server/result";
import { isBookAccess } from "@/lib/shared/bookAccess";
import { ALREADY_HERE, type ImportPreview } from "@/lib/shared/bookImport";

/** De dónde sale lo importado: una por fuente, guardadas en `Book.imports`. */
export type BookImport = {
  source: string; name: string; authors: string[]; url: string; fileName: string; date: Date;
  /** Unidades que se dejaron sin marcar. */
  skipped: string[];
  /** false = la importación se quedó a medias. */
  complete: boolean;
};
type TargetDoc = { _id: unknown; name: string; edition?: BookEdition; visibility?: string; imports?: BookImport[]; importing?: Date };

const NOT_FOUND = fail(404, "Libro no encontrado.");
const UNREADABLE = fail(400, "No se ha podido leer este archivo.");
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const targetFilter = (userId: string) => ({ owner: userId, systemId: IMPORT_SYSTEM, archived: { $ne: true } });

type Prepared = { fileName: string; converted: ConvertedBrew; target: TargetDoc | null; stored: StoredEntry[] };

// Lo común de analizar y guardar: el archivo convertido, el libro elegido y lo que ya tiene
async function prepare(userId: string, form: FormData): Promise<Result<Prepared>> {
  const input = await readBrewFile(form);
  if (!input.ok) return input;
  const bookId = text(form.get("bookId"));
  await connectDB();
  const target = bookId && isValidId(bookId)
    ? await Book.findOne({ _id: bookId, ...targetFilter(userId) }).select("name edition visibility imports importing").lean<TargetDoc>()
    : null;
  if (bookId && !target) return NOT_FOUND;

  let converted: ConvertedBrew;
  try {
    const bases = await loadBases(input.brew);
    const problem = checkCopyBudget(input.brew, bases);
    if (problem) return fail(400, problem);
    converted = convertBrew(input.brew, bases);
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
  return { ok: true, fileName: input.fileName, converted, target, stored };
}

// La lista de conjuros de una clase nombra versiones que pueden no existir, y esas se descartan: no cuentan como que faltan
const withoutLists = (e: BrewEntry): BrewEntry => (e.kind === "class" ? { ...e, data: { ...(e.data as ClassData), extraSpells: undefined } as ClassData } : e);

/** Qué pasaría al importar el archivo (`file`) en un libro (`bookId`, vacío si es nuevo). No guarda nada. */
export async function analyzeImport(userId: string, form: FormData): Promise<Result<{ preview: ImportPreview }>> {
  const prepared = await prepare(userId, form);
  if (!prepared.ok) return prepared;
  const { fileName, converted, target, stored } = prepared;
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
  const known = new Set([...inBook, ...converted.entries.keys()]);

  return {
    ok: true,
    preview: {
      fileName, sources: converted.sources, edition: converted.edition, problems: converted.problems, ignored: converted.ignored,
      books: books.map((b) => ({ id: String(b._id), name: b.name, edition: b.edition ?? null, visibility: isBookAccess(b.visibility) ? b.visibility : "private" })),
      officialSource: official?.name ?? null,
      units: converted.units.map((u) => {
        const state = states.get(u.key)!;
        const here = already.has(u.key) && !inBook.has(u.key);
        const reason = reasons.get(u.key);
        return {
          ...u, state, checked: state !== "blocked" && !here && !skipped.has(u.key),
          notes: here ? [...u.notes, ALREADY_HERE] : u.notes, ...(reason ? { reason } : {}),
        };
      }).sort((a, b) => a.name.localeCompare(b.name, "es")),
      missing: foreignKeys(entries.map(withoutLists), known).filter((k) => !links.refs.has(k)).length,
    },
  };
}
