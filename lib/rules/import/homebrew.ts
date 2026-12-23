// Suma archivos de homebrew de 5etools a los datos oficiales antes de normalizarlos. Módulo puro.
import { inferWeaponMasteries, type RawFiles } from "./normalize";

type BrewSource = { json: string; full?: string; url?: string; authors?: string[]; convertedBy?: string[] };
export type Homebrew = { _meta?: { sources?: BrewSource[]; edition?: string } } & Partial<Record<
  "class" | "subclass" | "classFeature" | "subclassFeature" | "classFluff" | "backgroundFluff" | "itemGroup" | "optionalfeature" | "race" | "subrace" | "background" | "feat"
  | "spell" | "item" | "baseitem" | "language" | "monster" | "action" | "condition" | "disease",
  unknown[]
>>;

/** Suma un archivo de homebrew a los datos de 5etools. */
export function withHomebrew(raw: RawFiles, brew: Homebrew): RawFiles {
  // Un archivo de un usuario puede traer cualquier cosa donde se espera una lista
  const list = (v: unknown) => (Array.isArray(v) ? v : []);
  const more = (base: unknown[] | undefined, extra: unknown) => [...(base ?? []), ...list(extra)];
  return {
    ...raw,
    classes: [...(raw.classes ?? []), {
      class: list(brew.class).map((c) => (c && typeof c === "object" ? inferWeaponMasteries(c as Record<string, unknown>, list(brew.classFeature)) : c)),
      subclass: list(brew.subclass), classFeature: list(brew.classFeature), subclassFeature: list(brew.subclassFeature),
    }],
    classFluff: [...(raw.classFluff ?? []), { classFluff: list(brew.classFluff) }],
    optionalFeatures: { optionalfeature: more(raw.optionalFeatures?.optionalfeature, brew.optionalfeature) },
    races: { race: more(raw.races?.race, brew.race), subrace: more(raw.races?.subrace, brew.subrace) },
    backgrounds: { background: more(raw.backgrounds?.background, brew.background) },
    backgroundFluff: { backgroundFluff: more(raw.backgroundFluff?.backgroundFluff, brew.backgroundFluff) },
    feats: { feat: more(raw.feats?.feat, brew.feat) },
    items: { item: more(raw.items?.item, brew.item), itemGroup: more(raw.items?.itemGroup, brew.itemGroup) },
    itemsBase: { baseitem: more(raw.itemsBase?.baseitem, brew.baseitem) },
    languages: { language: more(raw.languages?.language, brew.language) },
    spells: [...(raw.spells ?? []), { spell: list(brew.spell) }],
    bestiary: [...(raw.bestiary ?? []), { monster: list(brew.monster) }],
    actions: { action: more(raw.actions?.action, brew.action) },
    conditions: { condition: more(raw.conditions?.condition, brew.condition), disease: more(raw.conditions?.disease, brew.disease) },
  };
}
