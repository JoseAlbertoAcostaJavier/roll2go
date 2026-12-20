// Filtros de las listas de conjuros de la ficha (spec de conjuros §4.1): nombre sin tildes, niveles (0 = trucos),
// escuela y etiquetas. Funciones puras.
import { matchesTextSearch } from "@/lib/rules/catalog/search";
import type { SpellData } from "@/lib/rules/types";

export type SpellFilter = {
  name: string;
  /** Niveles marcados (0 = trucos); vacío = todos. */
  levels: number[];
  /** Letra de la escuela; "" = todas. */
  school: string;
  /** Etiquetas que tiene que tener (todas). */
  tags: string[];
  /** Lista de clase (`wizard`); "" = todas. Solo se ofrece en la página Conjuros de Sistemas. */
  list: string;
};

/** Clase por la que se puede filtrar: su identificador en `SpellData.classes` y su nombre. */
export type SpellListOption = { id: string; label: string };

export const EMPTY_SPELL_FILTER: SpellFilter = { name: "", levels: [], school: "", tags: [], list: "" };

type Filterable = { name: string; nameEs: string | null; data: Pick<SpellData, "level" | "school" | "tags"> & Partial<Pick<SpellData, "classes">> };

/** Si el conjuro pasa el filtro. */
export function matchesSpellFilter(spell: Filterable, f: SpellFilter): boolean {
  if (!matchesTextSearch(f.name, spell.nameEs, spell.name)) return false;
  if (f.levels.length && !f.levels.includes(spell.data.level)) return false;
  if (f.school && spell.data.school !== f.school) return false;
  if (f.list && !spell.data.classes?.includes(f.list)) return false;
  return f.tags.every((t) => spell.data.tags.includes(t));
}
