import "server-only";
// Dónde está lo que nombra un archivo importado y no trae: en el libro de destino, en los oficiales o en otro libro propio.
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { BookEntry } from "@/lib/models/BookEntry";
import type { BrewEntry } from "@/lib/rules/import/brew";
import { foreignKeys, type LinkTargets, type ParentTarget } from "@/lib/rules/import/links";
import type { ClassData, Ref, SpeciesData } from "@/lib/rules/types";

export const IMPORT_SYSTEM = "dnd-2024";

type Found = { book: unknown; key: string; superseded?: boolean; data?: Partial<ClassData & SpeciesData> };

/** `own`: claves que ya están o van a estar en el libro de destino, que no hay que buscar. */
export async function linkTargets(userId: string, bookId: string | null, entries: BrewEntry[], own: ReadonlySet<string>): Promise<LinkTargets> {
  const keys = foreignKeys(entries, own);
  const parentKeys = [...new Set(entries.flatMap((e) => (e.parent && !own.has(e.parent.key) ? [e.parent.key] : [])))];
  const refs = new Map<string, Ref>();
  const parents = new Map<string, ParentTarget>();
  if (!keys.length && !parentKeys.length) return { refs, parents };
  await connectDB();
  const books = (await Book.find({ systemId: IMPORT_SYSTEM, archived: { $ne: true }, $or: [{ owner: null }, { owner: userId }] })
    .select("owner key").lean()) as unknown as { _id: unknown; owner?: unknown; key?: string }[];
  const rank = new Map(books.map((b) => [String(b._id), String(b._id) === bookId ? 0 : b.owner ? 2 : 1]));
  const ids = [...rank.keys()];
  const search = async (wanted: string[], fields = ""): Promise<Map<string, Found[]>> => {
    const out = new Map<string, Found[]>();
    if (!wanted.length || !ids.length) return out;
    const docs = (await BookEntry.find({ book: { $in: ids }, key: { $in: wanted } }).select(`book key superseded ${fields}`).lean()) as unknown as Found[];
    for (const d of docs) out.set(d.key, [...(out.get(d.key) ?? []), d]);
    for (const list of out.values()) list.sort((a, b) => rank.get(String(a.book))! - rank.get(String(b.book))!);
    return out;
  };
  const refOf = (d: Found): Ref => ({ book: String(d.book), key: d.key });

  const exact = await search(keys);
  for (const [key, [first]] of exact) refs.set(key, refOf(first));
  // Un conjuro sin fuente (o del Manual de 2014, que es la que se supone) vale por su nombre, mejor el de 2024
  const spells = keys.filter((k) => !refs.has(k) && /^spell:[^|]+(?:\|phb)?$/.test(k));
  const siglas = [...new Set(["xphb", ...books.flatMap((b) => (b.key ? [b.key.toLowerCase()] : []))])];
  const named = (key: string) => siglas.map((s) => `${key.split("|")[0]}|${s}`);
  const byName = await search([...new Set(spells.flatMap(named))]);
  for (const key of spells) {
    const hit = named(key).map((k) => byName.get(k)?.[0]).find(Boolean);
    if (hit) refs.set(key, refOf(hit));
  }

  // Lo que ya no se ofrece porque hay versión de 2024 se cambia por ella; si no, nadie podría elegir lo que depende de ello
  const newer = (key: string) => `${key.split("|")[0]}|xphb`;
  const found = await search([...new Set(parentKeys.flatMap((k) => [k, newer(k)]))], "data.subclassLevel data.hasLineages");
  for (const key of parentKeys) {
    const offered = (k: string) => found.get(k)?.find((d) => !d.superseded && (!k.startsWith("species:") || d.data?.hasLineages));
    const same = offered(key);
    const target = same ?? offered(newer(key));
    if (target) parents.set(key, { ref: refOf(target), minLevel: same ? 1 : (target.data?.subclassLevel ?? 1) });
  }
  return { refs, parents };
}
