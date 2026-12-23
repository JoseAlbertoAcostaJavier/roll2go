// Elementos oficiales que un archivo de homebrew necesita para sus copias (`_copy`) y sus subespecies. Módulo puro.
import type { Homebrew } from "./homebrew";
import type { RawFiles } from "./normalize";

export const BASE_PROPS = [
  "race", "subrace", "background", "feat", "item", "itemGroup", "baseitem", "spell", "class", "subclass", "classFeature", "subclassFeature",
  "optionalfeature", "monster", "action", "condition", "disease", "language", "classFluff", "backgroundFluff",
] as const;
export type BaseProp = (typeof BASE_PROPS)[number];

type Rec = Record<string, unknown>;
const isObj = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const text = (v: unknown) => (typeof v === "string" || typeof v === "number" ? String(v).toLowerCase() : "");

/** Un objeto copia de cualquiera de las tres listas de objetos. */
export const ITEM_PROPS: BaseProp[] = ["item", "itemGroup", "baseitem"];

/** `nombre|fuente` en minúsculas, que es como `_copy` nombra su original. */
export const baseLookup = (raw: unknown) => (isObj(raw) ? `${text(raw.name)}|${text(raw.source)}` : "|");

// Los rasgos, subclases y subespecies repiten nombre y fuente: los distinguen estos campos
export const IDENTITY = ["className", "classSource", "level", "shortName", "subclassShortName", "subclassSource", "raceName", "raceSource"] as const;

/** Clave única de un elemento oficial dentro de su tipo. */
export function baseKey(prop: BaseProp, raw: unknown): string {
  const rec = isObj(raw) ? raw : {};
  return [prop, baseLookup(raw), ...IDENTITY.map((k) => text(rec[k]))].join("|").replace(/\|+$/, "");
}

/** Los elementos de cada tipo de un archivo; se omite lo que no es una lista de objetos. */
export const propItems = (brew: Homebrew, prop: BaseProp): Rec[] => {
  const list = brew[prop];
  return Array.isArray(list) ? list.filter(isObj) : [];
};

/** Los originales que nombran estos elementos, sin repetir. */
export function neededBases(brew: Homebrew): { prop: BaseProp; lookup: string }[] {
  const has = new Map(BASE_PROPS.map((prop) => [prop, new Set(propItems(brew, prop).map(baseLookup))]));
  const out = new Map<string, { prop: BaseProp; lookup: string }>();
  const need = (prop: BaseProp, lookup: string) => {
    const own = ITEM_PROPS.includes(prop) ? ITEM_PROPS : [prop];
    if (lookup !== "|" && !own.some((p) => has.get(p)!.has(lookup))) out.set(`${prop}:${lookup}`, { prop, lookup });
  };
  for (const prop of BASE_PROPS) {
    for (const raw of propItems(brew, prop)) {
      if (isObj(raw._copy)) need(prop, baseLookup(raw._copy));
      if (prop === "subrace" && raw.raceName) need("race", `${text(raw.raceName)}|${text(raw.raceSource)}`);
    }
  }
  return [...out.values()];
}

/** Agrupa originales sueltos con la forma de los archivos de 5etools. */
export function rawFilesFrom(bases: { prop: BaseProp; data: unknown }[]): RawFiles {
  const of = (prop: BaseProp) => bases.filter((b) => b.prop === prop).map((b) => b.data);
  return {
    races: { race: of("race"), subrace: of("subrace") },
    backgrounds: { background: of("background") },
    backgroundFluff: { backgroundFluff: of("backgroundFluff") },
    feats: { feat: of("feat") },
    items: { item: of("item"), itemGroup: of("itemGroup") },
    itemsBase: { baseitem: of("baseitem") },
    spells: [{ spell: of("spell") }],
    classes: [{ class: of("class"), subclass: of("subclass"), classFeature: of("classFeature"), subclassFeature: of("subclassFeature") }],
    classFluff: [{ classFluff: of("classFluff") }],
    optionalFeatures: { optionalfeature: of("optionalfeature") },
    bestiary: [{ monster: of("monster") }],
    actions: { action: of("action") },
    conditions: { condition: of("condition"), disease: of("disease") },
    languages: { language: of("language") },
  };
}
