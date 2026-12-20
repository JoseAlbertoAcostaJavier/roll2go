// Datos de la página Conjuros de la sección Sistemas. Solo para el servidor (los nombres de clase cargan `es.json`).
import type { EntryOption, SpellOption } from "@/lib/rules/catalog/types";
import type { SpellListOption } from "@/lib/rules/dnd2024/spells/spellFilters";
import { spellClassNames } from "@/lib/rules/dnd2024/spells/spellText";

const byLabel = (a: string, b: string) => a.localeCompare(b, "es");

/** Conjuros por nombre en español y sin el texto del material («V, S, M»), que es largo y se lee en la ficha. */
export function catalogSpells(spells: SpellOption[]): SpellOption[] {
  return spells
    .map((s) => ({ ...s, data: { ...s.data, components: s.data.components.replace(/M \(.*\)/, "M") } }))
    .sort((a, b) => byLabel(a.nameEs ?? a.name, b.nameEs ?? b.name));
}

// «class:demon hunter|wow» → «demon-hunter», como en `SpellData.classes`
const listIdOf = (key: string) => key.replace(/^class:/, "").split("|")[0].replace(/\s+/g, "-");

/** Clases con conjuros en la lista (sin las subclases que los conceden), por nombre. */
export function spellListOptions(spells: SpellOption[], classes: Pick<EntryOption, "ref" | "name" | "nameEs">[]): SpellListOption[] {
  // Si la clase está en varios libros, manda la que tiene nombre en español
  const names = new Map([...classes].sort((a, b) => Number(!!a.nameEs) - Number(!!b.nameEs)).map((c) => [listIdOf(c.ref.key), c.nameEs ?? c.name]));
  const ids = [...new Set(spells.flatMap((s) => s.data.classes))].filter((c) => !c.startsWith("subclass:"));
  // Primero el nombre en español que ya usa la ficha del conjuro («Artífice»); si no lo hay, el de la entrada
  const label = (id: string) => {
    const known = spellClassNames([id])[0];
    return known.toLowerCase() === id ? (names.get(id) ?? known) : known;
  };
  return ids.map((id) => ({ id, label: label(id) })).sort((a, b) => byLabel(a.label, b.label));
}
