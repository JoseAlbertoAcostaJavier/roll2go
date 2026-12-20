// Efectos de la ficha (sección «Efectos» de Combate, como la de Roll20): los que se encienden y apagan (Furia, un Escudo
// lanzado), los que siempre están (Defensa sin armadura, un anillo de protección) y los que crea el jugador. Los encendidos
// cuentan en los números de la ficha. Módulo puro.
import { fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { CustomEffect, EffectTarget, SheetCustom } from "@/lib/rules/dnd2024/sheet/sheet";
import type { Defenses, ItemBonuses, Ref } from "@/lib/rules/types";
import type { Part } from "./breakdown";
import type { ActiveItem } from "./itemEffects";

export const EFFECT_TARGET_NAMES: Record<EffectTarget, string> = {
  ac: "Clase de armadura", attack: "Ataques", damage: "Daño", saves: "Salvaciones", checks: "Pruebas",
  spellAttack: "Ataques de conjuro", spellDc: "CD de conjuros", speed: "Velocidad",
};

export type ToggleEffect = {
  id: string;
  name: string;
  /** Rasgo de esta clase o conjuro que lo da (nombre en inglés de la clave). */
  from: { class: string } | { spell: string };
  /** Bonificadores que suma; el daño de la Furia sale de la tabla de clase. */
  mods: Partial<Record<EffectTarget, number>>;
  /** Lo que se lee en la columna «Afecta a». */
  affects: string[];
  resist?: string[];
  /** Dura horas: un descanso corto no lo termina. */
  lasting?: true;
};

export const RAGE = "rage";
export const MAGE_ARMOR = "mage-armor";
export const HASTE = "haste";
const MAGE_ARMOR_BASE = 13;

export const TOGGLE_EFFECTS: ToggleEffect[] = [
  {
    id: RAGE, name: "Furia", from: { class: "barbarian" }, mods: {}, resist: ["bludgeoning", "piercing", "slashing"],
    affects: ["Daño con Fuerza", "Ventaja en pruebas y salvaciones de Fuerza", "Resistencia a contundente, cortante y perforante"],
  },
  {
    id: "innate-sorcery", name: "Hechicería innata", from: { class: "sorcerer" }, mods: { spellDc: 1 },
    affects: ["CD de conjuros", "Ventaja en ataques de conjuro"],
  },
  { id: "shield", name: "Escudo", from: { spell: "shield" }, mods: { ac: 5 }, affects: ["Clase de armadura"] },
  { id: "shield-of-faith", name: "Escudo de fe", from: { spell: "shield of faith" }, mods: { ac: 2 }, affects: ["Clase de armadura"] },
  { id: HASTE, name: "Acelerar", from: { spell: "haste" }, mods: { ac: 2 }, affects: ["Clase de armadura", "Velocidad ×2", "Ventaja en salvaciones de Destreza"] },
  { id: MAGE_ARMOR, name: "Armadura de mago", from: { spell: "mage armor" }, mods: {}, affects: ["Clase de armadura sin armadura"], lasting: true },
];

type Custom = Pick<SheetCustom, "effects" | "activeEffects">;
type ClassLevel = { name: string; level: number };

// Lo que hay encendido y sigue teniendo sentido: un rasgo de una clase que ya no tiene no cuenta
const activeToggles = (custom: Custom, classes: ClassLevel[]) => TOGGLE_EFFECTS.filter((e) => {
  const from = e.from;
  return custom.activeEffects?.includes(e.id) && (!("class" in from) || classes.some((c) => c.name === from.class));
});

export type ActiveEffects = {
  has: (id: string) => boolean;
  parts: (target: EffectTarget) => Part[];
  total: (target: EffectTarget) => number;
  defenses: { name: string; defenses: Defenses }[];
};

/** Efectos encendidos (del catálogo de efectos y propios), listos para sumar en `derive`. */
export function activeEffects(custom: Custom, classes: ClassLevel[]): ActiveEffects {
  const toggles = activeToggles(custom, classes);
  const own = (custom.effects ?? []).filter((e) => e.active && e.mod !== 0);
  const parts = (target: EffectTarget): Part[] => [
    ...toggles.flatMap((e) => (e.mods[target] ? [{ label: e.name, value: e.mods[target]! }] : [])),
    ...own.flatMap((e) => (e.affects.includes(target) ? [{ label: e.name, value: e.mod }] : [])),
  ];
  return {
    has: (id) => toggles.some((e) => e.id === id),
    parts,
    total: (target) => parts(target).reduce((t, p) => t + p.value, 0),
    defenses: toggles.flatMap((e) => (e.resist ? [{ name: e.name, defenses: { resist: e.resist } as Defenses }] : [])),
  };
}

/** Daño de la Furia por nivel de bárbaro, si el catálogo no trae la columna. */
export const rageDamageFallback = (level: number) => (level >= 16 ? 4 : level >= 9 ? 3 : 2);

/** CA con Armadura de mago (13 + DES), si mejora la que tiene sin armadura; el escudo y lo demás se suman aparte. */
export function withMageArmor(parts: Part[], dex: number): Part[] {
  const rest = parts.filter((p) => p.label === "Escudo");
  const own = parts.filter((p) => p.label !== "Escudo").reduce((t, p) => t + p.value, 0);
  return MAGE_ARMOR_BASE + dex <= own ? parts
    : [{ label: "Armadura de mago", value: MAGE_ARMOR_BASE }, { label: "Modificador de Destreza", value: dex }, ...rest];
}

/** Al descansar se acaban los efectos del catálogo; con un descanso corto siguen los que duran horas. Los propios no cambian. */
export const effectsAfterRest = (active: string[], long: boolean) =>
  (long ? [] : active.filter((id) => TOGGLE_EFFECTS.find((e) => e.id === id)?.lasting));

export type EffectRow = {
  key: string;
  name: string;
  /** «+2»; vacío si no es un número. */
  mod: string;
  affects: string[];
  active: boolean;
  /** `toggle`: del catálogo de efectos; `custom`: del jugador; `passive`: siempre activo, sin interruptor. */
  kind: "toggle" | "custom" | "passive";
  /** Id para encenderlo o apagarlo. */
  id?: string;
};

const BONUS_NAMES: [keyof ItemBonuses, string][] = [
  ["ac", "Clase de armadura"], ["saves", "Salvaciones"], ["attack", "Ataques con el arma"], ["damage", "Daño del arma"],
  ["spellAttack", "Ataques de conjuro"], ["spellDc", "CD de conjuros"], ["setScores", "Características"],
  ["addScores", "Características"], ["walk", "Velocidad"],
];
const SPEED_FEATURES = ["Movimiento rápido", "Movimiento sin armadura", "Dote: Veloz"];

function itemRow(item: ActiveItem, i: number): EffectRow[] {
  const b = item.data.bonuses;
  const given = BONUS_NAMES.filter(([k]) => b?.[k]);
  if (!b || given.length === 0) return [];
  // Con un solo valor para todo, ese; si fija puntuaciones o velocidad, sin número
  const values = [...new Set(given.map(([k]) => b[k]))];
  const mod = values.length === 1 && typeof values[0] === "number" && !b.walk ? fmtMod(values[0]) : "";
  return [{ key: `item:${item.name}:${i}`, name: item.name, mod, affects: [...new Set(given.map(([, n]) => n))], active: true, kind: "passive" }];
}

/** Filas de la sección, en orden: las que se encienden, las del jugador y las que siempre están. */
export function effectRows(input: {
  custom: Custom;
  classes: ClassLevel[];
  /** Conjuros del personaje. */
  spells: Ref[];
  rageDamage: number;
  acParts: Part[];
  speedParts: Part[];
  items: ActiveItem[];
}): EffectRow[] {
  const { custom, classes } = input;
  const on = activeToggles(custom, classes);
  const spells = new Set(input.spells.map((r) => bareName(r.key)));
  const toggles = TOGGLE_EFFECTS.filter((e) => on.includes(e)
    || ("class" in e.from ? classes.some((c) => "class" in e.from && c.name === e.from.class) : spells.has(e.from.spell)));
  const modOfToggle = (e: ToggleEffect) => (e.id === RAGE ? fmtMod(input.rageDamage)
    : e.id === MAGE_ARMOR ? `${MAGE_ARMOR_BASE} + DES` : fmtMod(Object.values(e.mods)[0] ?? 0));
  const unarmored = input.acParts.findIndex((p) => p.label.startsWith("Defensa sin armadura"));
  return [
    ...toggles.map((e): EffectRow => ({
      key: `effect:${e.id}`, id: e.id, name: e.name, mod: modOfToggle(e), affects: e.affects, active: on.includes(e), kind: "toggle",
    })),
    ...(custom.effects ?? []).map((e: CustomEffect): EffectRow => ({
      key: `effect:${e.id}`, id: e.id, name: e.name, mod: e.mod ? fmtMod(e.mod) : "", affects: e.affects.map((t) => EFFECT_TARGET_NAMES[t]),
      active: e.active, kind: "custom",
    })),
    // Detrás de la base y la Destreza va la característica que añade la Defensa sin armadura
    ...(unarmored < 0 ? [] : [{
      key: "passive:unarmored", name: "Defensa sin armadura", mod: fmtMod(input.acParts[unarmored + 2]?.value ?? 0),
      affects: ["Clase de armadura"], active: true, kind: "passive" as const,
    }]),
    ...input.speedParts.filter((p) => SPEED_FEATURES.includes(p.label)).map((p): EffectRow => ({
      key: `passive:${p.label}`, name: p.label.replace("Dote: ", ""), mod: `+${p.value} pies`, affects: ["Velocidad"], active: true, kind: "passive",
    })),
    ...input.items.flatMap(itemRow),
  ];
}
