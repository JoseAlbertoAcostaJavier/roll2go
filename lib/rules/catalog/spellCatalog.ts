// Datos de la página Conjuros de la sección Sistemas. Solo para el servidor (los nombres de clase cargan `es.json`).
import type { ClassData } from "@/lib/rules/types";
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
  const ids = [...new Set(spells.flatMap((s) => s.data.classes))].filter((c) => !c.startsWith("subclass:"));
  return listOptions(ids, classes);
}

/** Clases que lanzan conjuros, por nombre: a las que se puede asignar un conjuro escrito a mano. */
export function casterOptions(classes: Pick<EntryOption, "ref" | "name" | "nameEs" | "data">[]): SpellListOption[] {
  const casters = classes.filter((c) => (c.data as ClassData | null)?.spellcasting);
  return listOptions([...new Set(casters.map((c) => listIdOf(c.ref.key)))], casters);
}

// Si la clase está en varios libros, manda la que tiene nombre en español
function listOptions(ids: string[], classes: Pick<EntryOption, "ref" | "name" | "nameEs">[]): SpellListOption[] {
  const names = new Map([...classes].sort((a, b) => Number(!!a.nameEs) - Number(!!b.nameEs)).map((c) => [listIdOf(c.ref.key), c.nameEs ?? c.name]));
  // Primero el nombre en español que ya usa la ficha del conjuro («Artífice»); si no lo hay, el de la entrada
  const label = (id: string) => {
    const known = spellClassNames([id])[0];
    return known.toLowerCase() === id ? (names.get(id) ?? known) : known;
  };
  return ids.map((id) => ({ id, label: label(id) })).sort((a, b) => byLabel(a.label, b.label));
}
