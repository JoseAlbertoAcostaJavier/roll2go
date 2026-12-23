// Objetos mejorados («Espada larga +1»): qué se puede mejorar y qué cambia. 5etools los da como una regla sobre un objeto base, así
// que no están en el catálogo: la mejora se guarda en la línea del inventario. Módulo puro.
import type { ItemData } from "@/lib/rules/types";
import { MAX_ITEM_NAME } from "./limits";
import type { ItemBonus } from "./sheet";

export const ITEM_BONUSES: readonly ItemBonus[] = [1, 2, 3];
export const isItemBonus = (v: unknown): v is ItemBonus => (ITEM_BONUSES as readonly unknown[]).includes(v);

const AMMO_TYPES = new Set(["A", "AF"]);
const RARITIES = ["uncommon", "rare", "very rare", "legendary"];

/** Armas, armaduras, escudos y munición que no son ya mágicos. `data`: los del catálogo, sin mejorar. */
export const canImprove = (data: ItemData | undefined): data is ItemData =>
  !!data && !data.rarity && (!!data.weapon || !!data.armor || AMMO_TYPES.has(data.type));

/**
 * Los datos del catálogo con la mejora. La munición solo cambia de rareza: la ficha no sabe con cuál se dispara, y con
 * `bonuses` contaría como algo que se equipa.
 */
export function withBonus(data: ItemData, bonus: ItemBonus | undefined): ItemData {
  if (!bonus || !canImprove(data)) return data;
  const { weapon, armor } = data;
  // Las armaduras son un grado más raras que lo demás
  const rarity = RARITIES[bonus - 1 + (armor && armor.category !== "shield" ? 1 : 0)];
  if (weapon) return { ...data, rarity, bonuses: { attack: bonus, ...(weapon.damage ? { damage: bonus } : {}) } };
  return armor ? { ...data, rarity, bonuses: { ac: bonus } } : { ...data, rarity };
}

/** El nombre de la línea al pasar de una mejora a otra: «Espada larga +1» → «Espada larga +3» → «Espada larga». */
export function improvedName(name: string, from: ItemBonus | undefined, to: ItemBonus | undefined): string {
  const suffix = (bonus: ItemBonus | undefined) => (bonus ? ` +${bonus}` : "");
  const base = from && name.endsWith(suffix(from)) ? name.slice(0, -suffix(from).length) : name;
  return to ? base.slice(0, MAX_ITEM_NAME - suffix(to).length) + suffix(to) : base;
}
