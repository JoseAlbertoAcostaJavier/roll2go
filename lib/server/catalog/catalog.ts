import "server-only";
import { spellAreaInText } from "@/lib/rules/dnd2024/spells/spellArea";
import mongoose from "mongoose";
import { unstable_cache } from "next/cache";
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import { Campaign } from "@/lib/models/Campaign";
import { User } from "@/lib/models/User";
import { sharedBooksOf, visibleBooksOf } from "@/lib/server/catalog/books";
import { isBookAccess } from "@/lib/shared/bookAccess";
import { isMasteryWeapon } from "@/lib/rules/dnd2024/levels/masteries";
import { CORE_BOOK_KEY, pickBooks } from "@/lib/rules/catalog/pickBooks";
import { normalizeName, validateEntryData } from "@/lib/rules/schemas";
import { bbcodeToText } from "@/lib/utils/bbcode";
import { spellSummary, withHigherLevels } from "@/lib/rules/dnd2024/spells/spellText";
import { inSpellList, spellRowOf, type SpellRow } from "@/lib/rules/catalog/spellRows";
import { extraListsOf, withExtraLists } from "@/lib/rules/catalog/classSpellLists";
import { withFeature } from "@/lib/rules/dnd2024/sheet/backgroundText";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { BackgroundData, ClassData, EntryKind, ItemData, Ref, SpellData } from "@/lib/rules/types";
import type { BookEdition, CatalogEntry, EntryOption, SpellOption } from "@/lib/rules/catalog/types";
import type { NameRow } from "@/lib/rules/catalog/mentions";
import { compareItemRows, itemRowOf, type ItemRow } from "@/lib/rules/catalog/itemRows";
import type { BookSummary } from "@/lib/rules/catalog/bookCatalog";
import type { MonsterOption } from "@/lib/rules/catalog/monsterRows";
import { searchScore } from "@/lib/rules/catalog/search";
import { catalogSearchFilter } from "./searchFilter";

export { pickBooks };
export type { CatalogEntry, EntryOption, SpellOption };

/** La campaña no existe o el usuario no es miembro (las rutas responden 404). */
export class NotFoundError extends Error {
  constructor(message = "Campaña no encontrada.") {
    super(message);
    this.name = "NotFoundError";
  }
}

const MAX_RESULTS = 2000;
const CACHE_SECONDS = 3600;
// Solo estos tipos devuelven `data` en el listado; el resto lo omite para aligerar la respuesta
// (las dotes y los rasgos opcionales, para filtrarlos por categoría en las elecciones de clase; los idiomas, por
// estándar o raro)
const KINDS_WITH_DATA: readonly EntryKind[] = ["species", "lineage", "class", "background", "feat", "optionalFeature", "language"];

/* Libros que el usuario puede usar para crear un personaje:
   visibles (oficiales públicos del sistema + propios) ∩ campaña ∩ elegidos, más los que comparte el director.
   Sin usuario (el catálogo público de Sistemas), los oficiales; una campaña exige usuario. */
export async function usableBooks(opts: {
  userId: string | null;
  systemId: string;
  campaignId?: string;
  chosenBooks?: string[];
}): Promise<string[]> {
  const options = await visibleBooksOf(opts.userId, opts.systemId);
  const visible = options.map((b) => b.id);
  const core = options.filter((b) => b.key === CORE_BOOK_KEY).map((b) => b.id);

  let shared: string[] = [];
  let campaign: { restrictBooks: boolean; allowedBooks: string[] } | null = null;
  if (opts.campaignId) {
    if (!opts.userId || !mongoose.isValidObjectId(opts.campaignId)) throw new NotFoundError();
    await connectDB();
    const doc = await Campaign.findOne({ _id: opts.campaignId, members: opts.userId })
      .select("owner systemId restrictBooks allowedBooks sharedBooks")
      .lean();
    if (!doc) throw new NotFoundError();
    campaign = { restrictBooks: !!doc.restrictBooks, allowedBooks: (doc.allowedBooks ?? []).map(String) };
    if (doc.sharedBooks?.length && doc.systemId === opts.systemId) shared = (await sharedBooksOf(doc)).map((b) => b.id);
  }

  return pickBooks({ visible, campaign, chosen: opts.chosenBooks ?? [], core, shared });
}

type EntryDoc = {
  book: unknown;
  key: string;
  name: string;
  nameEs?: string;
  nameLower: string;
  srd52?: boolean;
  page?: number | null;
  data?: unknown;
};

// Lo que cada entrada lleva de su libro: el nombre y, en los propios, la edición que declara
type BookInfo = { name: string; edition?: BookEdition };
const NO_BOOK: BookInfo = { name: "" };

const imageUrl = (id: unknown) => (id ? `/api/images/${id}` : null);

const toOption = (d: EntryDoc, book: BookInfo, withData: boolean): EntryOption => ({
  ref: { book: String(d.book), key: d.key },
  name: d.name,
  nameEs: d.nameEs || null,
  bookName: book.name,
  ...(book.edition ? { edition: book.edition } : {}),
  srd52: !!d.srd52,
  data: withData ? (d.data ?? null) : null,
});

const NOT_SUPERSEDED = { superseded: { $ne: true } };
const validIds = (books: string[]) => [...new Set(books)].filter((id) => mongoose.isValidObjectId(id)).sort();

async function bookInfos(ids: string[]): Promise<Map<string, BookInfo>> {
  const docs = (await Book.find({ _id: { $in: ids } }).select("name edition").lean()) as unknown as (BookInfo & { _id: unknown })[];
  return new Map(docs.map((b) => [String(b._id), { name: b.name, ...(b.edition ? { edition: b.edition } : {}) }]));
}

/* Una lista del catálogo para un conjunto de libros: una sola consulta aunque haya decenas de libros. La clave de caché lleva
   los libros y las etiquetas `book:<id>` permiten invalidar la lista al editar cualquiera de ellos. */
function cachedList<T>(name: string, args: string[], ids: string[], load: (names: Map<string, BookInfo>) => Promise<T[]>): Promise<T[]> {
  if (!ids.length) return Promise.resolve([]);
  return unstable_cache(
    async () => {
      await connectDB();
      return load(await bookInfos(ids));
    },
    [name, ids.join(","), ...args],
    { tags: ids.map((id) => `book:${id}`), revalidate: CACHE_SECONDS },
  )();
}

/* Entradas de un tipo en los libros dados, ordenadas por nombre (sin tildes); `q` busca por prefijo. Se omiten las de libros que
   ya no existen y aquellas cuyo `data` no es válido para su tipo (p. ej. las de usuario aún sin rellenar), para que el asistente
   no ofrezca opciones con las que no puede trabajar. */
export async function listEntries(opts: {
  books: string[];
  kind: EntryKind;
  parent?: string;
  /** El libro de `parent`, si dos libros pueden traer la misma clave. */
  parentBook?: string;
  q?: string;
}): Promise<EntryOption[]> {
  const { kind } = opts;
  const parent = opts.parent ?? "";
  const parentBook = opts.parentBook ?? "";
  const q = normalizeName((opts.q ?? "").trim());
  const ids = validIds(opts.books);
  return cachedList("rules-entries-v16", [kind, parent, parentBook, q], ids, async (names) => {
    const withData = KINDS_WITH_DATA.includes(kind);
    const filter: Record<string, unknown> = { book: { $in: ids }, kind, ...NOT_SUPERSEDED };
    if (parent) filter["parent.key"] = parent;
    if (parentBook) filter["parent.book"] = parentBook;
    if (q) Object.assign(filter, catalogSearchFilter(q, kind));
    const docs = (await BookEntry.find(filter)
      .select("-description -descriptionEs -foundry")
      .sort({ nameLower: 1 })
      .limit(MAX_RESULTS)
      .lean()) as unknown as EntryDoc[];
    return docs
      .filter((d) => names.has(String(d.book)) && validateEntryData(kind, d.data).ok)
      .sort((a, b) => q ? searchScore(q, a.nameEs, a.name) - searchScore(q, b.nameEs, b.name) : 0)
      .map((d) => toOption(d, names.get(String(d.book))!, withData));
  });
}

/** Los legados de los libros dados por especie («libro:clave»), ordenados por nombre. Un libro propio puede añadirlos a la especie de otro. */
export async function listLineages(books: string[]): Promise<Record<string, EntryOption[]>> {
  const ids = validIds(books);
  const rows = await cachedList("rules-lineages-v1", [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "lineage", ...NOT_SUPERSEDED })
      .select("-description -descriptionEs -foundry")
      .sort({ nameLower: 1 })
      .lean()) as unknown as (EntryDoc & { parent?: { book: unknown; key: string } })[];
    return docs
      .filter((d) => names.has(String(d.book)) && d.parent && validateEntryData("lineage", d.data).ok)
      .map((d) => ({ species: `${String(d.parent!.book)}:${d.parent!.key}`, option: toOption(d, names.get(String(d.book))!, true) }));
  });
  const out: Record<string, EntryOption[]> = {};
  for (const { species, option } of rows) (out[species] ??= []).push(option);
  return out;
}

// Objetos (con `data`) que cumplen `match` y son válidos, de los libros dados y ordenados por nombre
async function listItems(cacheName: string, books: string[], match: Record<string, unknown>, keep: (data: ItemData) => boolean) {
  const ids = validIds(books);
  return cachedList(cacheName, [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "item", ...NOT_SUPERSEDED, ...match })
      .select("-description -descriptionEs -foundry")
      .sort({ nameLower: 1 })
      .lean()) as unknown as EntryDoc[];
    return docs
      .filter((d) => names.has(String(d.book)) && validateEntryData("item", d.data).ok && keep(d.data as ItemData))
      .map((d) => toOption(d, names.get(String(d.book))!, true));
  });
}

/** Armas con propiedad de maestría de los libros dados, ordenadas por nombre. */
export function listMasteryWeapons(books: string[]): Promise<EntryOption[]> {
  return listItems("rules-mastery-weapons-v4", books, { "data.weapon.mastery": { $exists: true } }, isMasteryWeapon);
}

/** Objetos no mágicos que pueden ser la elección de un paquete de equipo (juegos, instrumentos, herramientas de artesano y armas
 *  sencillas o marciales), con `data` para filtrarlos con `choiceMatches`; de los libros dados, ordenados por nombre. */
export function listChoiceItems(books: string[]): Promise<EntryOption[]> {
  return listItems("rules-choice-items-v4", books, {
    "data.rarity": { $exists: false },
    $or: [{ "data.type": { $in: ["GS", "INS", "AT"] } }, { "data.weapon.category": { $in: ["simple", "martial"] } }],
  }, () => true);
}

/** Objetos de los libros dados en filas ligeras, para la ventana «Añadir objetos»; ordenados por nombre. */
export async function listItemRows(books: string[]): Promise<ItemRow[]> {
  const ids = validIds(books);
  return cachedList("rules-item-rows-v2", [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "item", ...NOT_SUPERSEDED })
      .select("book key name nameEs nameLower data description descriptionEs")
      .sort({ nameLower: 1 })
      .lean()) as unknown as FullEntryDoc[];
    return docs
      .filter((d) => names.has(String(d.book)) && validateEntryData("item", d.data).ok)
      .map((d) => itemRowOf(toEntry(d, names.get(String(d.book))!)))
      .sort(compareItemRows);
  });
}

/** Conjuros de los libros dados con datos y resumen, para la pestaña Conjuros (sin el límite del listado); ordenados por nombre. */
export async function listSpells(books: string[]): Promise<SpellOption[]> {
  const ids = validIds(books);
  const [spells, lists] = await Promise.all([ownSpells(ids), extraLists(ids)]);
  return withExtraLists(spells, lists);
}

// Las listas de conjuros que traen las clases importadas de esos libros
async function extraLists(ids: string[]): Promise<Map<string, string[]>> {
  const classes = await cachedList("rules-extra-spells-v1", [], ids, async () => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "class", "data.extraSpells.0": { $exists: true }, ...NOT_SUPERSEDED })
      .select("identifier data.extraSpells")
      .lean()) as unknown as { identifier?: string; data: Pick<ClassData, "extraSpells"> }[];
    return docs.map((d) => ({ identifier: d.identifier ?? "", data: { extraSpells: d.data.extraSpells } }));
  });
  return extraListsOf(classes);
}

function ownSpells(ids: string[]): Promise<SpellOption[]> {
  return cachedList("rules-spells-v6", [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "spell", ...NOT_SUPERSEDED })
      .select("-foundry")
      .sort({ nameLower: 1 })
      .lean()) as unknown as FullEntryDoc[];
    return spellOptionsOf(docs, names);
  });
}

function spellOptionsOf(docs: FullEntryDoc[], names: Map<string, BookInfo>): SpellOption[] {
  return docs
    .filter((d) => names.has(String(d.book)) && validateEntryData("spell", d.data).ok)
    .map((d) => {
      // La mejora va también al final de la descripción, que se pide al abrir la ficha del conjuro
      const data = { ...(d.data as SpellData) };
      delete data.higherLevels;
      const area = spellAreaInText(d.description || "");
      if (area) data.area = area;
      const summary = spellSummary(d.descriptionEs || d.description || "");
      return { ...toOption(d, names.get(String(d.book))!, false), data, summary };
    });
}

/** Como `listSpells`, para la ficha de un personaje: con los conjuros que ya tiene (`refs`) aunque se retiraran del libro. */
export async function listSheetSpells(books: string[], refs: Ref[]): Promise<SpellOption[]> {
  const listed = await listSpells(books);
  const known = new Set(listed.map((s) => refKey(s.ref)));
  const missing = refs.filter((r) => validRef(r) && books.includes(r.book) && !known.has(refKey(r)));
  if (!missing.length) return listed;
  await connectDB();
  const ids = validIds(missing.map((r) => r.book));
  const [docs, names, lists] = await Promise.all([
    BookEntry.find({ $or: missing.map((r) => ({ book: r.book, key: r.key })) }).select("-foundry").lean() as unknown as Promise<FullEntryDoc[]>,
    bookInfos(ids),
    extraLists(validIds(books)),
  ]);
  return [...listed, ...withExtraLists(spellOptionsOf(docs, names), lists)];
}

/** Criaturas de los libros dados sin su perfil (son miles), para el Bestiario; ordenadas por nombre. El perfil se pide con `getEntry`. */
export async function listMonsters(books: string[]): Promise<MonsterOption[]> {
  const ids = validIds(books);
  return cachedList("rules-monsters-v2", [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "monster", ...NOT_SUPERSEDED, "data.type": { $type: "string" } })
      .select("book key name nameEs nameLower srd52 portraitId data.type data.alignment data.cr")
      .sort({ nameLower: 1 })
      .lean()) as unknown as (EntryDoc & { portraitId?: unknown; data: Partial<MonsterOption["data"]> })[];
    return docs.filter((d) => names.has(String(d.book))).map((d) => ({
      ...toOption(d, names.get(String(d.book))!, false),
      data: { type: d.data.type ?? "", alignment: d.data.alignment ?? [], cr: d.data.cr ?? "" },
      portraitUrl: imageUrl(d.portraitId),
    }));
  });
}

// Next descarta las etiquetas de caché a partir de unas 128: los resúmenes se guardan en lotes más pequeños
const SUMMARY_BATCH = 100;
const SUMMARY_TEXT = 300;

/** Libros dados con el principio de su presentación (en texto) y cuántas entradas trae cada uno de cada tipo, para la página Libros de reglas. */
export async function listBookSummaries(books: string[]): Promise<BookSummary[]> {
  const all = validIds(books);
  const batches: string[][] = [];
  for (let i = 0; i < all.length; i += SUMMARY_BATCH) batches.push(all.slice(i, i + SUMMARY_BATCH));
  return (await Promise.all(batches.map(summariesOf))).flat();
}

function summariesOf(ids: string[]): Promise<BookSummary[]> {
  return cachedList("rules-book-summaries-v4", [], ids, async () => {
    const [docs, counts] = await Promise.all([
      Book.find({ _id: { $in: ids } }).lean(),
      BookEntry.aggregate<{ _id: { book: unknown; kind: EntryKind }; n: number }>([
        { $match: { book: { $in: ids.map((id) => new mongoose.Types.ObjectId(id)) }, ...NOT_SUPERSEDED } },
        { $group: { _id: { book: "$book", kind: "$kind" }, n: { $sum: 1 } } },
      ]),
    ]);
    type Doc = { _id: unknown; owner?: unknown; key?: string; systemId: string; name: string; description?: string; visibility?: string; license?: { type?: BookSummary["license"]; attribution?: string }; edition?: BookEdition; imageId?: unknown; archived?: boolean; imports?: unknown[] };
    const list = docs as unknown as Doc[];
    const owners = [...new Set(list.flatMap((b) => (b.owner ? [String(b.owner)] : [])))];
    const users = (await User.find({ _id: { $in: owners } }).select("username displayName").lean()) as unknown as { _id: unknown; username: string; displayName?: string }[];
    const author = new Map(users.map((u) => [String(u._id), { id: String(u._id), name: u.displayName || u.username, username: u.username }]));
    return list
      .map((b) => ({
        id: String(b._id), key: b.key ?? "", systemId: b.systemId, name: b.name, description: bbcodeToText(b.description ?? "").trim().slice(0, SUMMARY_TEXT),
        license: b.license?.type ?? "own", attribution: b.license?.attribution ?? "",
        ...(b.edition ? { edition: b.edition } : {}),
        visibility: isBookAccess(b.visibility) ? b.visibility : "private" as const,
        imageUrl: b.imageId ? `/api/images/${b.imageId}` : null, archived: !!b.archived, imported: !!b.imports?.length,
        author: b.owner ? (author.get(String(b.owner)) ?? null) : null,
        counts: Object.fromEntries(counts.filter((c) => String(c._id.book) === String(b._id)).map((c) => [c._id.kind, c.n])),
      }));
  });
}

export type BookContent = EntryOption & { /** Id de la entrada, para su página en un libro propio. */ id: string; kind: EntryKind; parent: string | null };

/** Entradas de un libro (nombre, tipo y referencia), para su página en Libros de reglas; ordenadas por nombre. */
export async function listBookContents(bookId: string): Promise<BookContent[]> {
  return cachedList("rules-book-contents-v2", [], validIds([bookId]), async (names) => {
    const docs = (await BookEntry.find({ book: bookId, ...NOT_SUPERSEDED })
      .select("book key kind name nameEs nameLower srd52 parent")
      .sort({ nameLower: 1 })
      .lean()) as unknown as (EntryDoc & { _id: unknown; kind: EntryKind; parent?: { key: string } })[];
    return docs.map((d) => ({ id: String(d._id), ...toOption(d, names.get(bookId) ?? NO_BOOK, false), kind: d.kind, parent: d.parent?.key ?? null }));
  });
}

/** Acciones básicas de combate (entradas `action`) de los libros dados, completas y ordenadas por nombre. */
export async function listActions(books: string[]): Promise<CatalogEntry[]> {
  const ids = validIds(books);
  return cachedList("rules-actions-v7", [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: "action", ...NOT_SUPERSEDED })
      .select("-foundry")
      .sort({ nameLower: 1 })
      .lean()) as unknown as FullEntryDoc[];
    return docs
      .filter((d) => names.has(String(d.book)) && validateEntryData("action", d.data).ok)
      .map((d) => toEntry(d, names.get(String(d.book))!));
  });
}

/** Especies, legados, clases, subclases, rasgos opcionales, dotes, trasfondos o estados de los libros dados, completas (con descripción) y válidas, para las páginas de la sección Sistemas. */
export async function listFullEntries(books: string[], kind: "species" | "lineage" | "class" | "subclass" | "optionalFeature" | "feat" | "background" | "condition"): Promise<CatalogEntry[]> {
  const ids = validIds(books);
  return cachedList("rules-full-v5", [kind], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind, ...NOT_SUPERSEDED })
      .select("-foundry")
      .sort({ nameLower: 1 })
      .lean()) as unknown as FullEntryDoc[];
    return docs
      .filter((d) => names.has(String(d.book)) && validateEntryData(kind, d.data).ok)
      .map((d) => toEntry(d, names.get(String(d.book))!));
  });
}

// Tipos que el Asistente de Rol busca por su nombre en las preguntas (sin rasgos de clase, idiomas ni tablas de nombres)
const NAME_INDEX_KINDS: EntryKind[] = [
  "condition", "action", "spell", "feat", "class", "subclass", "species", "lineage", "background", "optionalFeature", "item", "monster",
];

/** Nombre, tipo y referencia de las entradas de los libros dados que el Asistente de Rol puede citar. */
export async function listNameIndex(books: string[]): Promise<NameRow[]> {
  const ids = validIds(books);
  return cachedList("rules-name-index-v1", [], ids, async (names) => {
    const docs = (await BookEntry.find({ book: { $in: ids }, kind: { $in: NAME_INDEX_KINDS }, ...NOT_SUPERSEDED })
      .select("book key kind name nameEs")
      .lean()) as unknown as (EntryDoc & { kind: EntryKind })[];
    return docs
      .filter((d) => names.has(String(d.book)))
      .map((d) => ({ ref: { book: String(d.book), key: d.key }, kind: d.kind, name: d.name, nameEs: d.nameEs || null }));
  });
}

/** Filas ligeras de una lista de clase (`ALL_LISTS`: de todas) en los libros dados, ordenadas por nombre. */
export async function listSpellRows(books: string[], list: string): Promise<SpellRow[]> {
  return (await listSpells(books)).filter((s) => inSpellList(s.data.classes, list)).map(spellRowOf);
}

type FullEntryDoc = EntryDoc & {
  description?: string;
  origin?: unknown;
  portraitId?: unknown;
  imageId?: unknown;
  lore?: string;
  loreEs?: string;
  descriptionEs?: string;
  identifier?: string;
  parent?: { book: unknown; key: string };
  foundry?: unknown;
};

// La mejora de un conjuro importado ya va al final de su texto; la de uno escrito a mano, en su campo
function spanishText(d: FullEntryDoc): string {
  const text = d.descriptionEs ?? "";
  const spell = d.data as Partial<SpellData> | null | undefined;
  return d.key.startsWith("spell:") && !d.origin && !d.description && spell?.higherLevels ? withHigherLevels(text, spell.higherLevels, spell.level ?? 1) : text;
}

// El rasgo de un trasfondo va detrás del texto que se vaya a enseñar: el español o, sin traducir, el original
function textsOf(d: FullEntryDoc): Pick<CatalogEntry, "description" | "descriptionEs"> {
  const texts = { description: d.description ?? "", descriptionEs: spanishText(d) };
  const feature = d.key.startsWith("background:") ? (d.data as Partial<BackgroundData> | null | undefined)?.feature : undefined;
  const field = texts.descriptionEs || !texts.description ? "descriptionEs" : "description";
  return { ...texts, [field]: withFeature(texts[field], feature) };
}

const toEntry = (d: FullEntryDoc, book: BookInfo): CatalogEntry => ({
  ...toOption(d, book, true),
  ...textsOf(d),
  lore: d.lore ?? "",
  loreEs: d.loreEs ?? "",
  identifier: d.identifier ?? "",
  page: d.page ?? null,
  parent: d.parent ? { book: String(d.parent.book), key: d.parent.key } : null,
  foundry: d.foundry ?? null,
  ...(d.portraitId ? { portraitUrl: imageUrl(d.portraitId) } : {}),
  ...(d.imageId ? { imageUrl: imageUrl(d.imageId) } : {}),
});

const validRef = (ref: Ref) => mongoose.isValidObjectId(ref.book) && typeof ref.key === "string";

// Entrada completa por referencia, sin comprobar visibilidad (quien llama debe haberla comprobado)
export async function getEntry(ref: Ref): Promise<CatalogEntry | null> {
  if (!validRef(ref)) return null;
  await connectDB();
  const doc = await BookEntry.findOne({ book: ref.book, key: ref.key }).lean();
  if (!doc) return null;
  const books = await bookInfos([ref.book]);
  return toEntry(doc as unknown as FullEntryDoc, books.get(ref.book) ?? NO_BOOK);
}

const BATCH_SIZE = 200;

/** Como getEntry para varias referencias: una consulta por lote de 200. Las que no existen no aparecen. */
export async function getEntries(refs: Ref[]): Promise<CatalogEntry[]> {
  const valid = refs.filter(validRef);
  if (valid.length === 0) return [];
  await connectDB();
  const batches: Ref[][] = [];
  for (let i = 0; i < valid.length; i += BATCH_SIZE) batches.push(valid.slice(i, i + BATCH_SIZE));
  const docs = (await Promise.all(batches.map((b) =>
    BookEntry.find({ $or: b.map((r) => ({ book: r.book, key: r.key })) }).lean(),
  ))).flat() as unknown as FullEntryDoc[];
  const books = await bookInfos([...new Set(docs.map((d) => String(d.book)))]);
  return docs.map((d) => toEntry(d, books.get(String(d.book)) ?? NO_BOOK));
}

/** Cómo se llama cada una de estas entradas, en español si está traducida. */
export async function namesOf(refs: Ref[]): Promise<(ref: Ref) => string> {
  const names = new Map((await getEntries(refs)).map((e) => [refKey(e.ref), e.nameEs ?? e.name]));
  return (ref) => names.get(refKey(ref)) ?? bareName(ref.key);
}

// Como getEntry, pero solo si el libro de la referencia está entre los permitidos
export async function resolveRef(ref: Ref, books: string[]): Promise<CatalogEntry | null> {
  return (await getEntriesIn([ref], books))[0] ?? null;
}

/** Como getEntries, pero solo de los libros permitidos, y los conjuros con las listas de las clases importadas de esos libros. */
export async function getEntriesIn(refs: Ref[], books: string[]): Promise<CatalogEntry[]> {
  const allowed = refs.filter((r) => books.includes(r.book));
  const [entries, lists] = await Promise.all([
    getEntries(allowed),
    allowed.some((r) => String(r.key).startsWith("spell:")) ? extraLists(validIds(books)) : new Map<string, string[]>(),
  ]);
  return withExtraLists(entries, lists);
}
