// Contenido exportado a FoundryVTT. Sin dependencias en ejecución: lo comparten la web y el módulo de Foundry.
//
// HTML seguro: solo `text` y `details.backstory`. Todo lo demás que escribe el jugador es TEXTO PLANO (los otros `details`,
// `otherPossessions`, las notas de los objetos, `details` y `notes` de lo personalizado, la descripción de los estados): hay que
// escaparlo antes de ponerlo en un campo HTML. `data` es el dato del catálogo tal cual y puede llevar BBCode.
import type { EffectTarget } from "@/lib/rules/dnd2024/sheet/sheet";
import type { Ability, EntryKind } from "@/lib/rules/types";

export const FOUNDRY_FORMAT = "roll2go-character";
export const FOUNDRY_FORMAT_VERSION = 1;

export type ExportBook = { id: string; key: string; name: string; license: "own" | "srd" | "official"; attribution: string; /** Edición de sus reglas; sin ella, 2024. */ rules?: "2014" | "2024" };

/**
 * Contador de usos. Una especie puede tener varios. `short`: lo que vuelve con un descanso corto. `formula`: en los que solo
 * dice el texto del rasgo, el máximo como fórmula de dnd5e; la ficha de Roll2Go no los cuenta.
 */
export type ExportUse = { key: string; name: string; max: number; used: number; short: "all" | "none" | number; formula?: string };

/** Datos de una entrada del catálogo. Si ya no existe, `data` es null y no hay texto. */
export type ExportCatalog = {
  kind: EntryKind; key: string; bookId: string; identifier: string;
  name: string; nameEs: string | null; srd: boolean;
  /** HTML seguro, en español si existe. */
  text?: string;
  data: unknown;
  /** Datos de Foundry en la forma abreviada de 5etools. */
  foundry?: unknown;
};

/** Opción elegida de un rasgo (Protector, Presa del cazador…). `entry` es null si no está en el catálogo. */
export type ExportChoice = { key: string; name: string; entry: ExportCatalog | null };

/** Rasgo de una especie. `text` es HTML seguro; `nameEs` es null si va en inglés. En un legado, `text` va vacío. */
export type ExportTrait = { name: string; nameEs: string | null; text: string; foundry?: unknown };

export type ExportEntry = ExportCatalog & {
  /** Estable entre exportaciones del mismo personaje. */
  instanceId: string;
  /** Quién lo concede y a qué nivel: de clase en rasgos y opciones; de personaje en las dotes (null: elegida al subir). */
  from?: { instanceId: string | null; level: number };
  uses?: ExportUse[];
  chosen?: ExportChoice[];
  /** Solo en especies y legados: los que tiene a su nivel. */
  traits?: ExportTrait[];
};

export type ExportClass = {
  instanceId: string; subclass: string | null; level: number;
  /** PG de cada nivel de esta clase, sin Constitución. */
  hp: ("max" | number)[];
};

export type ExportSpell = ExportCatalog & {
  instanceId: string;
  /** `instanceId` de la clase o subclase lanzadora; null si viene de especie, dote o rasgo. */
  caster: string | null;
  /** «libro:clave» de la clase, especie, dote o rasgo que lo da. */
  giver: string | null;
  /** Lo que lo da: la clase, la subclase, «Legado: Drow», «Dominio de conjuros»… */
  origin: string;
  /** null: Roll2Go no la sabe (la ficha usa Inteligencia). */
  ability: Ability | null;
  /**
   * `spell` y `pact` gastan espacios; `atwill`, nada; `innate`, solo sus usos; `special`, lo que diga el texto de quien lo da
   * (solo como ritual, una vez al día, a cambio de otro recurso…): no debe ofrecerse como gratuito.
   */
  method: "spell" | "pact" | "innate" | "atwill" | "special";
  prepared: "always" | "prepared" | "unprepared";
  /** Lanzamientos sin espacio por descanso largo; con `short`, también vuelven con uno corto. */
  uses?: { max: number; used: number; short?: true; /** Clave del contador en Roll2Go, para devolver lo gastado. */ key?: string };
  /** Roll2Go deja prepararlo y quitarlo fuera de la subida de nivel. */
  canPrepare?: true;
};

export type ExportItem = {
  /** Id de la línea del inventario. */
  instanceId: string;
  /** null en los objetos personalizados. */
  entry: ExportCatalog | null;
  name: string; quantity: number; equipped: boolean; attuned: boolean;
  container: string | null; notes: string;
  /** Mejora «+1» a «+3» sobre `entry`, que es el objeto normal; `name` ya la lleva. */
  bonus?: 1 | 2 | 3;
  /** Lo que declara su texto. `uses`: al agotarse se gasta la unidad; `charges`: se recargan. */
  uses?: { max: number; used: number; kind: "uses" | "charges" };
  /** Solo en los personalizados: peso por unidad y si se puede equipar. */
  weight?: number;
  equippable?: boolean;
  /** Si Roll2Go deja equiparlo. */
  canEquip?: boolean;
};

export type ExportCustom =
  | { instanceId: string; kind: "attack"; name: string; range: string; hit: string; damage: string; notes: string }
  | { instanceId: string; kind: "action"; group: "action" | "bonus" | "reaction" | "other"; name: string; details: string }
  | { instanceId: string; kind: "feature"; section: "clase" | "especie" | "dotes" | "otros"; name: string; source: string; text: string };

export type FoundryExport = {
  format: typeof FOUNDRY_FORMAT;
  formatVersion: typeof FOUNDRY_FORMAT_VERSION;
  exportedAt: string;
  system: { id: "dnd-2024" };
  character: {
    id: string; name: string; updatedAt: string; url: string; hasPortrait: boolean;
    details: {
      pronouns: string[]; alignment: string; size: "S" | "M" | "L" | null;
      age: string; gender: string; eyes: string; hair: string; skin: string; height: string; weight: string; faith: string;
      appearance: string; personality: string; ideals: string; bonds: string; flaws: string;
      organizations: string; allies: string; enemies: string; notes: string;
      /** HTML seguro. */
      backstory: string;
      extraNotes: { title: string; text: string }[];
    };
  };
  books: ExportBook[];
  /** Sin objetos mágicos ni efectos encendidos: los aplica Foundry. */
  abilities: Record<Ability, number>;
  proficiencies: {
    saves: Ability[];
    /** 0,5 = media competencia; 2 = pericia. Solo las que no son 0. */
    skills: Record<string, 0.5 | 1 | 2>;
    armor: string[]; weapons: string[]; tools: string[];
    /** `key` es null en los escritos a mano; `bookId`, también en los que da la clase (Común…). */
    languages: { key: string | null; bookId: string | null; name: string }[];
    /** Armas con maestría. */
    masteries: { key: string; bookId: string }[];
  };
  /** Sin las de objetos y efectos. `type` null: elección sin hacer. */
  defenses: { kind: "resist" | "immune" | "vulnerable" | "conditionImmune"; type: string | null }[];
  /** Con los rasgos de clase y especie ya incluidos: para comprobar, no para escribir (FoundryVTT los suma otra vez). */
  darkvision: number;
  speed: number;
  classes: ExportClass[];
  /** Si hay legado, su velocidad y sus defensas sustituyen a las de la especie. */
  entries: ExportEntry[];
  spells: ExportSpell[];
  inventory: ExportItem[];
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  otherPossessions: string;
  custom: ExportCustom[];
  /** Efectos y estados creados por el jugador, encendidos o no. No están sumados en ningún valor. */
  customEffects: { instanceId: string; name: string; mod: number; affects: EffectTarget[]; active: boolean }[];
  customConditions: { instanceId: string; name: string; description: string; active: boolean }[];
  state: {
    xp: number;
    hp: { current: number; temp: number };
    /** Como `sheet.slotsUsed`: nivel del espacio o `pact`. */
    slotsUsed: Record<string, number>;
    /** Por `instanceId` de la clase. */
    hitDiceUsed: Record<string, number>;
    exhaustion: number; inspiration: boolean; conditions: string[];
    /** Efectos de las reglas encendidos en Roll2Go (Furia, Escudo…). Tampoco están sumados. */
    activeEffects: string[];
  };
  /** Con los objetos equipados y sin efectos encendidos. */
  expected: {
    level: number; hpMax: number; ac: number; initiative: number; speed: number;
    abilities: Record<Ability, number>; saves: Record<Ability, number>; skills: Record<string, number>;
    /** Por `instanceId` de la clase o subclase lanzadora. */
    spellDc: Record<string, number>;
    slots: { levels: Record<string, number>; pact: { count: number; level: number } | null };
  };
};

/**
 * Un cambio de «Actualizar Roll2Go», desde FoundryVTT. Las claves son las de lo exportado (`instanceId`, línea de
 * inventario, clave del uso); el servidor las traduce a la ficha. `temp`: id del objeto en FoundryVTT, para devolver su línea.
 */
export type FoundryPushChange =
  | { kind: "hp"; current: number; temp: number }
  | { kind: "hitDice"; classId: string; used: number }
  | { kind: "slot"; level: string; used: number }
  | { kind: "featureUse"; key: string; used: number }
  | { kind: "inspiration"; value: boolean }
  | { kind: "condition"; key: string; active: boolean }
  | { kind: "exhaustion"; level: number }
  | { kind: "coins"; coins: { cp: number; sp: number; ep: number; gp: number; pp: number } }
  | { kind: "xp"; value: number }
  | { kind: "prepare"; caster: string; spell: { book: string; key: string }; prepared: boolean }
  | { kind: "spellUse"; key: string; used: number }
  | { kind: "itemUpdate"; line: string; quantity?: number; equipped?: boolean; attuned?: boolean; used?: number }
  | {
    kind: "itemAdd"; temp: string; name: string; quantity: number; weight: number; ref: { book: string; key: string } | null;
    /** Va en «Equipamiento» si queda como personalizado; equipado y sintonizado se ponen solo si la ficha lo admite. */
    equipment?: boolean; equipped?: boolean; attuned?: boolean;
  }
  | { kind: "itemRemove"; line: string };

/** Lo que envía el módulo. `base`: `character.updatedAt` de la ficha que leyó; si ya no coincide, no se escribe nada. */
export type FoundryPush = { characterId: string; key: string; base: string; changes: FoundryPushChange[] };
/** Respuesta: la nueva fecha de la ficha y la línea de cada objeto añadido, por su `temp`. */
export type FoundryPushResult = { updatedAt: string; added: Record<string, string> };
