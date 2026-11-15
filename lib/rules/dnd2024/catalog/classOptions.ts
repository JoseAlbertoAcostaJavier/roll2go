// Pestañas de opciones de la página de una clase (Metamagia, Invocaciones, Estilos de combate…): salen de las progresiones de
// la clase (rasgos opcionales por tipo y dotes por categoría). Los dones épicos, comunes a todas, no llevan pestaña. Módulo puro.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ClassData, FeatData, LevelCounts, OptionalFeatureData } from "@/lib/rules/types";

export type OptionGroup = { id: string; title: string; level: number; featureTypes: string[]; featCodes: string[] };

const EPIC_BOON = "EB";
// Nombre en español de cada tipo de opción (código de 5etools); los demás usan el de los datos
const TITLES: Record<string, string> = {
  MM: "Metamagia",
  EI: "Invocaciones sobrenaturales",
  FS: "Estilos de combate",
  BC: "Maldiciones de sangre",
  CR: "Ritos carmesí",
};

const firstLevel = (levels: LevelCounts) => Math.min(...Object.keys(levels).map(Number));

export function classOptionGroups(data: ClassData): OptionGroup[] {
  const { optionalFeatures = [], feats = [] } = data.progressions ?? {};
  return [
    ...optionalFeatures
      .filter((o) => !o.featureType.includes(EPIC_BOON))
      .map((o) => ({ id: o.featureType[0].toLowerCase(), title: TITLES[o.featureType[0]] ?? o.name, level: firstLevel(o.levels), featureTypes: o.featureType, featCodes: [] })),
    ...feats
      .filter((f) => !f.category.includes(EPIC_BOON))
      .map((f) => ({ id: f.category[0].toLowerCase(), title: TITLES[f.category[0]] ?? f.category[0], level: firstLevel(f.levels), featureTypes: [], featCodes: f.category })),
  ];
}

export type ClassOption = { entry: CatalogEntry; level: number };

/** Las opciones de una pestaña: rasgos opcionales de sus tipos o dotes de sus códigos, por nivel y nombre. */
export function optionsOf(group: OptionGroup, optionalFeatures: CatalogEntry[], feats: CatalogEntry[]): ClassOption[] {
  const fromFeatures = optionalFeatures.flatMap((e) => {
    const d = e.data as OptionalFeatureData;
    return d.featureType?.some((t) => group.featureTypes.includes(t)) ? [{ entry: e, level: Math.max(d.prerequisite?.level ?? 0, group.level) }] : [];
  });
  const fromFeats = feats.flatMap((e) => {
    const code = (e.data as FeatData).categoryCode;
    return code && group.featCodes.includes(code) ? [{ entry: e, level: group.level }] : [];
  });
  const label = (o: ClassOption) => o.entry.nameEs ?? o.entry.name;
  return [...fromFeatures, ...fromFeats].sort((a, b) => a.level - b.level || label(a).localeCompare(label(b), "es"));
}
