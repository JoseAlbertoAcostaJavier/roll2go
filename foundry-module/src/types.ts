// Tipos propios del módulo. Los documentos de FoundryVTT se tratan como datos: solo se nombra lo que el módulo escribe.
export type Rec = Record<string, unknown>;

/** Datos de un objeto (Item) de dnd5e, listos para crearlo. */
export type ItemSource = {
  _id?: string; name: string; type: string; img?: string | null; system: Rec; effects?: unknown[]; flags?: Rec; _stats?: Rec;
};
export type CompendiumDoc = { uuid: string; source: ItemSource };

/** Casillas de «Qué importar». */
export const SECTIONS = [
  "name", "abilities", "classes", "origin", "features", "hp", "hitDice", "slots", "uses", "xp", "languages", "weapons", "gear", "coins",
  "spells", "biography", "image",
] as const;
export type Section = (typeof SECTIONS)[number];

/** Lo convertido y los motivos (claves de `lang`, sin el prefijo) de lo que no se ha podido. */
export type Converted<T> = { value: T; missing: string[] };
