// Icono de lo que no está en los compendios, según qué es. Salen todos de dnd5e, que está en cualquier mundo donde se importe.
import type { Rec } from "../types";

const ROOT = "systems/dnd5e/icons/";
const CLASSES = new Set(["barbarian", "bard", "cleric", "druid", "fighter", "monk", "paladin", "ranger", "rogue", "sorcerer", "warlock", "wizard"]);
const SCHOOL_FILES: Record<string, string> = {
  abj: "abjuration", con: "conjuration", div: "divination", enc: "enchantment", evo: "evocation", ill: "illusion", nec: "necromancy", trs: "transmutation",
};
const ITEM_FILES: Record<string, string> = {
  spell: "spell", class: "class", subclass: "subclass", weapon: "weapon", equipment: "equipment", consumable: "consumable", tool: "tool",
  container: "container", loot: "loot", race: "race", background: "background", feat: "feature",
};

/** Icono provisional mientras se crea el objeto; al final se cambia por el de su tipo. */
export const PLACEHOLDER = "icons/svg/item-bag.svg";

export function iconFor(item: { type: string; system: Rec }): string {
  const { type, system } = item;
  const school = type === "spell" ? SCHOOL_FILES[String(system.school)] : undefined;
  if (school) return `${ROOT}svg/schools/${school}.svg`;
  const cls = String(type === "class" ? system.identifier : type === "subclass" ? system.classIdentifier : "");
  return CLASSES.has(cls) ? `${ROOT}classes/${cls}.webp` : `${ROOT}svg/items/${ITEM_FILES[type] ?? "loot"}.svg`;
}

const GENERIC = new Set([
  // Los que ponía antes Roll2Go
  ...["mystery-man", "book", "item-bag", "daze", "sword", "shield", "chest", "aura"].map((n) => `icons/svg/${n}.svg`),
  ...Object.values(SCHOOL_FILES).map((n) => `${ROOT}svg/schools/${n}.svg`), ...Object.values(ITEM_FILES).map((n) => `${ROOT}svg/items/${n}.svg`),
  ...[...CLASSES].map((n) => `${ROOT}classes/${n}.webp`),
]);

/** Si nadie ha elegido ese icono: se puede cambiar por otro mejor. */
export const isGenericIcon = (img: string | null | undefined): boolean => !img || GENERIC.has(img);
