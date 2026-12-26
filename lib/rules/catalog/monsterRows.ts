// Filas y filtros del Bestiario de Sistemas. Módulo puro.
import { matchesTextSearch } from "@/lib/rules/catalog/search";
import { entrySlug, type BookKeys } from "@/lib/rules/catalog/slugs";
import type { EntryOption } from "@/lib/rules/catalog/types";
import { alignmentLabel, crRank, monsterCategory, monsterTypes, type MonsterCategory } from "@/lib/rules/dnd2024/catalog/monsterLabels";
import type { MonsterData } from "@/lib/rules/types";

/** Criatura sin su perfil: lo justo para la lista y para encontrarla por su dirección. */
export type MonsterOption = Omit<EntryOption, "data"> & { data: Pick<MonsterData, "type" | "alignment" | "cr">; portraitUrl: string | null };

export type MonsterRow = {
  slug: string;
  name: string;
  /** Nombre en inglés, si es distinto (también se busca por él). */
  original: string;
  type: string;
  alignment: string;
  cr: string;
  book: string;
  basic: boolean;
  portraitUrl: string | null;
};

export function monsterRow(e: MonsterOption, keys: BookKeys): MonsterRow {
  const name = e.nameEs ?? e.name;
  return {
    slug: entrySlug(e, keys), name, original: name === e.name ? "" : e.name, type: e.data.type, alignment: alignmentLabel(e.data.alignment),
    cr: e.data.cr, book: e.bookName, basic: e.srd52, portraitUrl: e.portraitUrl,
  };
}

export type MonsterSort = "name" | "cr";
export type MonsterFilter = { q: string; category: MonsterCategory | ""; type: string; from: string; to: string; sort: MonsterSort };
export const EMPTY_MONSTER_FILTER: MonsterFilter = { q: "", category: "", type: "", from: "", to: "", sort: "name" };

/** Lee los filtros de la dirección (los desconocidos se ignoran). */
export function monsterFilterFrom(params: URLSearchParams): MonsterFilter {
  const get = (k: string) => params.get(k) ?? "";
  const category = get("category");
  const cr = (k: string) => (crRank(get(k)) < 0 ? "" : get(k));
  return {
    q: get("q"), category: category === "monster" || category === "beast" || category === "npc" ? category : "", type: get("type"),
    from: cr("from"), to: cr("to"), sort: get("sort") === "cr" ? "cr" : "name",
  };
}

/** Los filtros como query string, sin los vacíos. */
export function monsterFilterQuery(f: MonsterFilter): string {
  const changed = Object.entries(f).filter(([k, v]) => v && v !== EMPTY_MONSTER_FILTER[k as keyof MonsterFilter]);
  return new URLSearchParams(changed).toString();
}

/** Filas que cumplen los filtros, en orden. Con un límite de desafío, las criaturas sin desafío quedan fuera. */
export function filterMonsters(rows: MonsterRow[], f: MonsterFilter): MonsterRow[] {
  const min = f.from ? crRank(f.from) : -1;
  const max = f.to ? crRank(f.to) : Infinity;
  const shown = rows.filter((r) => {
    const rank = crRank(r.cr);
    return (!f.category || monsterCategory(r.type) === f.category)
      && (!f.type || monsterTypes(r.type).includes(f.type))
      && rank >= min && rank <= max && !(f.to && rank < 0)
      && matchesTextSearch(f.q, r.name, r.original);
  });
  // `sort` es estable: con el mismo desafío se mantiene el orden por nombre
  return f.sort === "cr" ? shown.sort((a, b) => crRank(a.cr) - crRank(b.cr)) : shown;
}
