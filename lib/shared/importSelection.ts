// Qué se marca y se desmarca en la revisión de un archivo de 5etools. Módulo puro.
import { matchesTextSearch } from "@/lib/rules/catalog/search";
import type { PreviewUnit } from "@/lib/shared/bookImport";
import type { EntryKind } from "@/lib/rules/types";

export const initialSelection = (units: PreviewUnit[]): Set<string> => new Set(units.filter((u) => u.checked).map((u) => u.key));

/** Marca o desmarca varias. Una subclase arrastra a su clase, y una clase a sus subclases, si solo están en este archivo. */
export function setUnits(units: PreviewUnit[], selected: ReadonlySet<string>, keys: string[], on: boolean): Set<string> {
  const next = new Set(selected);
  const byKey = new Map(units.map((u) => [u.key, u]));
  const wanted = new Set(keys);
  for (const key of keys) {
    const u = byKey.get(key);
    if (!u || u.state === "blocked") continue;
    if (!on) next.delete(key);
    else {
      next.add(key);
      if (u.needsParent && u.requires) next.add(u.requires);
    }
  }
  if (!on) for (const u of units) if (u.needsParent && u.requires && wanted.has(u.requires)) next.delete(u.key);
  return next;
}

export const toggleUnit = (units: PreviewUnit[], selected: ReadonlySet<string>, key: string): Set<string> =>
  setUnits(units, selected, [key], !selected.has(key));

/** Las de un tipo (`null`, todas) cuyo nombre, o el de su clase o especie, coincide con la búsqueda. */
export const filterUnits = (units: PreviewUnit[], q: string, kind: EntryKind | null): PreviewUnit[] =>
  units.filter((u) => (!kind || u.kind === kind) && matchesTextSearch(q, u.name, u.detail));

/** Cuántas hay marcadas y cuántas entradas son, con sus rasgos y legados. */
export function selectionSummary(units: PreviewUnit[], selected: ReadonlySet<string>): { units: number; entries: number } {
  const on = units.filter((u) => selected.has(u.key));
  return { units: on.length, entries: on.reduce((n, u) => n + 1 + u.children.length, 0) };
}
