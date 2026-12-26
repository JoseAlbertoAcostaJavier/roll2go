// Cómo se lleva y se gasta un objeto: si va en «Equipamiento» (se empuña o se lleva puesto), si se apila al repetirlo y
// cuántos usos o cargas tiene. Los usos se leen de su propio texto, para que valga con cualquier libro. Módulo puro.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ItemData } from "@/lib/rules/types";
import type { InventoryItem } from "./sheet";

// 5etools no marca la ropa ni los objetos que se llevan puestos: se reconocen por su nombre en inglés (la clave)
const WORN = /\b(?:clothes|robes?|costume|vestments?|cloak|cape|mantle|boots|slippers|gloves|gauntlets?|bracers?|belt|girdle|sash|wraps|hat|helm|helmet|headband|circlet|crown|cap of|goggles|eyes of|mask|amulet|necklace|periapt|medallion|talisman|brooch|scarab|ring|backpack|haversack|pouch|quiver|bag of holding|bolt case|scroll case)\b/;
// Anillos, varas, varitas y canalizadores mágicos: se llevan puestos o en la mano
const HELD_TYPES = new Set(["RG", "RD", "WD", "SCF"]);
// Gemas y objetos de arte, munición, comida, pociones…: nunca se equipan, se llamen como se llamen
const NEVER_TYPES = new Set(["$A", "$G", "$C", "A", "AF", "P", "SC", "FD", "TG", "MNT", "VEH", "SHP", "AIR", "SPC", "TAH"]);

/** Nombre en inglés de la clave: «item:healer's kit|xphb» → «healer's kit». */
const keyName = (key: string) => key.replace(/^[^:]*:/, "").split("|")[0].toLowerCase();

/** Si se puede equipar: armas, armaduras, objetos con efectos y lo que se lleva puesto o en la mano (ropa, mochila, anillo). */
export function canEquip(d: ItemData | undefined, key = ""): boolean {
  if (!d) return false;
  if (d.weapon || d.armor || d.defenses || d.bonuses || d.wearable) return true;
  const type = (d.type ?? "").split("|")[0];
  return HELD_TYPES.has(type) || (!NEVER_TYPES.has(type) && WORN.test(keyName(key)));
}

export type ItemUses = {
  /** Por unidad. */
  max: number;
  /** `uses`: al agotarse se gasta la unidad (útiles de sanador); `charges`: se recargan (una varita). */
  kind: "uses" | "charges";
};

const NUMBERS: Record<string, number> = {
  un: 1, una: 1, one: 1, dos: 2, two: 2, tres: 3, three: 3, cuatro: 4, four: 4, cinco: 5, five: 5, seis: 6, six: 6,
  siete: 7, seven: 7, ocho: 8, eight: 8, nueve: 9, nine: 9, diez: 10, ten: 10, doce: 12, twelve: 12, veinte: 20, twenty: 20,
};
const USES = /\b(?:tienen?|has|have)\s+([\p{L}\d]+)\s+(usos?|uses?|cargas?|charges?)(?![\p{L}])/iu;

/** Usos o cargas que declara el texto del objeto («tienen diez usos», «has 7 charges»); `null` si no tiene. */
export function itemUses(entry: Pick<CatalogEntry, "description" | "descriptionEs"> | null | undefined): ItemUses | null {
  const m = USES.exec((entry?.descriptionEs || entry?.description || "").replace(/\[[^\]]*\]/g, ""));
  if (!m) return null;
  const max = NUMBERS[m[1].toLowerCase()] ?? Number(m[1]);
  if (!Number.isInteger(max) || max < 1) return null;
  return { max, kind: /^[cC]/.test(m[2]) ? "charges" : "uses" };
}

const CONSUMABLE = /^(?:acid|alchemist's fire|antitoxin|basic poison|holy water|oil|perfume|torch|candle)\b/;
/** Objetos que se gastan enteros al usarlos (una poción, un frasco de aceite): su contador es la cantidad. */
export const isConsumable = (d: ItemData, key: string) => d.type === "P" || d.type === "SC" || CONSUMABLE.test(keyName(key));

const sameText = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Línea del inventario a la que se suma un objeto añadido, en vez de crear otra. No se apilan los contenedores (cada uno
 * lleva lo suyo) ni lo que se sintoniza (va por unidad), ni las líneas con notas propias o mejoradas.
 */
export function stackTarget(
  items: InventoryItem[],
  added: Pick<InventoryItem, "ref" | "name" | "notes" | "weight" | "equipment">,
  data: ItemData | undefined,
): InventoryItem | undefined {
  if (added.notes || data?.container || data?.attunement) return undefined;
  return items.find((i) => {
    if (i.notes || i.attuned || i.bonus) return false;
    if (added.ref) return i.ref?.book === added.ref.book && i.ref.key === added.ref.key;
    return !i.ref && sameText(i.name, added.name) && (i.weight ?? 0) === (added.weight ?? 0) && !!i.equipment === !!added.equipment;
  });
}
