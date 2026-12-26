// Filas de la página de Trasfondos de la sección Sistemas: lo que se enseña de cada uno y sus facetas para los mismos
// filtros que el creador (libro, habilidades, características que mejora y dote de origen). Módulo puro.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { equipmentOptionText } from "@/lib/rules/catalog/catalogPages";
import { backgroundFacets, entryIs2024, type Facets } from "@/lib/rules/dnd2024/optionFilters";
import { ABILITY_NAMES, skillName, toolName } from "@/lib/rules/dnd2024/sheet/labels";
import type { BackgroundData, Ref } from "@/lib/rules/types";

export type BackgroundRow = {
  key: string;
  name: string;
  /** Nombre original, para buscar también en inglés (vacío si es el mismo). */
  nameEn: string;
  book: string;
  is2024: boolean;
  /** De las Reglas básicas (SRD 5.2.1). */
  basic: boolean;
  feat: string | null;
  skills: string[];
  abilities: string[];
  tools: string[];
  /** Opciones de equipo: «(A) …», «(B) 50 po». */
  equipment: string[];
  description: string;
  translated: boolean;
  /** Presentación narrativa, preferentemente en español; vacía si no hay. */
  lore: string;
  loreTranslated: boolean;
  /** Ideas para la ficha; `null` si no trae. */
  suggestions: BackgroundData["suggestions"] | null;
  facets: Facets;
};

/** Lo que cita un trasfondo: su dote y los objetos de su equipo. */
export const backgroundRefs = (d: BackgroundData): Ref[] =>
  [...(d.feat ? [d.feat] : []), ...Object.values(d.equipment ?? {}).flat().flatMap((p) => (p.ref ? [p.ref] : []))];

export function backgroundRow(e: CatalogEntry, nameOf: (ref: Ref) => string): BackgroundRow {
  const data = e.data as BackgroundData;
  const name = e.nameEs ?? e.name;
  return {
    key: `${e.ref.book}:${e.ref.key}`,
    name,
    nameEn: name === e.name ? "" : e.name,
    book: e.bookName,
    is2024: entryIs2024(e),
    basic: e.srd52,
    feat: data.feat ? nameOf(data.feat) : null,
    skills: data.skills.map(skillName),
    // Los trasfondos de antes de 2024 no mejoran características concretas (traen las seis): no se listan
    abilities: data.abilities.length >= 6 ? [] : data.abilities.map((a) => ABILITY_NAMES[a]),
    tools: data.tools.map(toolName),
    equipment: Object.keys(data.equipment ?? {})
      .sort()
      .map((letter) => `(${letter}) ${equipmentOptionText(data.equipment[letter], nameOf)}`),
    // Si la descripción es solo la lista de resumen (los de 2024), repetiría lo que ya enseñan la fila y el equipo: no
    // se muestra. Los antiguos traen después sus rasgos y su ambientación, y esos sí
    description: onlySummaryList(e.descriptionEs || e.description) ? "" : e.descriptionEs || e.description,
    translated: !!e.descriptionEs || !e.description,
    lore: e.loreEs || e.lore || "",
    loreTranslated: !!e.loreEs || !e.lore,
    suggestions: data.suggestions ?? null,
    facets: backgroundFacets(e),
  };
}

/** Si el texto es una única lista BBCode y nada más (el resumen de los trasfondos de 2024). */
export const onlySummaryList = (bbcode: string) => /^\s*\[list\](?:(?!\[list\])[\s\S])*\[\/list\]\s*$/i.test(bbcode);

/** Por nombre visible, sin distinguir tildes; a igual nombre, los de 2024 primero y luego por libro. */
export function sortBackgroundRows(rows: BackgroundRow[]): BackgroundRow[] {
  return [...rows].sort(
    (a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base" }) || Number(b.is2024) - Number(a.is2024) || a.book.localeCompare(b.book, "es"),
  );
}
