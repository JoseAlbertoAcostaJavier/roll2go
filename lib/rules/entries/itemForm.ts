// Formulario de un objeto (arma, armadura o equipo) ⇄ `ItemData`, con los códigos de 5etools que entiende la ficha. Módulo puro.
import { CONDITION_NAMES, DAMAGE_CODE_NAMES, DAMAGE_TYPE_NAMES, MASTERY_NAMES, RARITY_NAMES, WEAPON_CATEGORY_NAMES, WEAPON_PROPERTY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { ABILITIES, type Ability, type Defenses, type ItemBonuses, type ItemData } from "@/lib/rules/types";
import { defineForm, read, type Before, type Checker } from "./formKit";

/** Un precio como se escribe: admite coma. */
export type Price = { amount: string; coin: string };
export type ItemShape = "weapon" | "armor" | "gear";
export type ItemFields = {
  shape: ItemShape;
  /** Código de 5etools: `M`, `R`, `LA`, `MA`, `HA`, `S`, `G`, `T`… */
  type: string;
  /** `amount` y `weight` (libras), como se escriben: admiten coma. */
  price: Price;
  weight: string;
  rarity: string;
  attunement: boolean;
  wearable: boolean;
  /** Alcance en pies. */
  weapon: { category: string; damage: string; damageType: string; properties: string[]; mastery: string; normal: number | null; long: number | null } | null;
  armor: { ac: number; dex: string; stealth: boolean } | null;
  /** Lo que suma a la CA un arma que también protege. Va aparte de `armor`: pasar por la pestaña de armadura no la convierte en escudo. */
  protects: { ac: number } | null;
  bonuses: Record<ItemBonusId, number>;
  setScores: Record<Ability, number | null>;
  addScores: Record<Ability, number | null>;
  walk: number | null;
  defenses: Record<DefenseId, string[]>;
};

export const ITEM_BONUS_IDS = ["ac", "saves", "attack", "damage", "spellAttack", "spellDc"] as const;
type ItemBonusId = (typeof ITEM_BONUS_IDS)[number];
export const DEFENSE_IDS = ["resist", "immune", "vulnerable", "conditionImmune"] as const;
type DefenseId = (typeof DEFENSE_IDS)[number];
/** Tipos de cada forma; el primero, el de un objeto nuevo. */
export const ITEM_TYPES: Record<ItemShape, readonly string[]> = {
  weapon: ["M", "R"],
  armor: ["LA", "MA", "HA", "S"],
  gear: ["G", "OTH", "AT", "T", "GS", "INS", "SCF", "P", "SC", "RG", "WD", "RD", "A", "FD", "TG", "$G", "$A", "MNT", "TAH", "VEH", "EXP"],
};
/** Monedas, de mayor a menor, y lo que valen en piezas de cobre. */
export const COINS: Record<string, number> = { ppt: 1000, po: 100, pe: 50, pp: 10, pc: 1 };
/** Lo que suma la Destreza con una armadura. */
const DEX_CAPS: Record<string, number | null> = { full: null, max2: 2, none: 0 };
const ARMOR_CATEGORIES: Record<string, string> = { LA: "light", MA: "medium", HA: "heavy", S: "shield" };
/** La Destreza que corresponde a cada armadura, al elegirla. */
export const armorDex = (type: string) => (type === "MA" ? "max2" : type === "HA" ? "none" : "full");
/** Solo tienen alcance las armas a distancia y las arrojadizas. */
export const hasRange = (type: string, properties: string[]) => type === "R" || properties.includes("T");

const each = <K extends string, R>(keys: readonly K[], value: R) => Object.fromEntries(keys.map((k) => [k, value])) as Record<K, R>;
const readScores = read.obj(each(ABILITIES, read.nullable(read.num)));
const readItem = read.obj({
  shape: ((v) => (v === "weapon" || v === "armor" ? v : "gear")) as (v: unknown) => ItemShape,
  type: read.text, price: read.obj({ amount: read.text, coin: read.text }), weight: read.text, rarity: read.text, attunement: read.bool, wearable: read.bool,
  weapon: read.nullable(read.obj({
    category: read.text, damage: read.text, damageType: read.text, properties: read.list(read.text), mastery: read.text,
    normal: read.nullable(read.num), long: read.nullable(read.num),
  })),
  armor: read.nullable(read.obj({ ac: read.num, dex: read.text, stealth: read.bool })),
  protects: read.nullable(read.obj({ ac: read.num })),
  bonuses: read.obj(each(ITEM_BONUS_IDS, read.num)), setScores: readScores, addScores: readScores, walk: read.nullable(read.num),
  defenses: read.obj(each(DEFENSE_IDS, read.list(read.text))),
});

export const NEW_PRICE: Price = { amount: "", coin: "po" };
const NEW_ITEM: ItemFields = {
  shape: "gear", type: "G", price: NEW_PRICE, weight: "", rarity: "", attunement: false, wearable: false, weapon: null, armor: null, protects: null,
  bonuses: each(ITEM_BONUS_IDS, 0), setScores: each(ABILITIES, null), addScores: each(ABILITIES, null), walk: null,
  defenses: { resist: [], immune: [], vulnerable: [], conditionImmune: [] },
};
/** Bloques con los que se abre cada forma. */
export const NEW_WEAPON: NonNullable<ItemFields["weapon"]> = { category: "simple", damage: "", damageType: "", properties: [], mastery: "", normal: null, long: null };
export const NEW_ARMOR: NonNullable<ItemFields["armor"]> = { ac: 11, dex: "full", stealth: false };

const decimal = (n: number) => (n ? String(n).replace(".", ",") : "");
/** «1.5» o «1,5» → 1,5; vacío → 0; `NaN` si no es un número positivo. */
const parseDecimal = (v: string) => {
  const t = v.trim().replace(",", ".");
  return !t ? 0 : /^\d{1,7}(\.\d{1,4})?$/.test(t) ? Number(t) : NaN;
};

/** Piezas de cobre → cómo se escriben, sin pasar de las de oro, que es como dan los precios los manuales. */
export function priceOf(value: number): Price {
  if (!value) return NEW_PRICE;
  const coin = ["po", "pp"].find((c) => value % COINS[c] === 0) ?? "pc";
  return { amount: decimal(value / COINS[coin]), coin };
}

/** Lo que vale en piezas de cobre; `NaN` si no se entiende. */
export const priceValue = (p: Price) => Math.round(parseDecimal(p.amount) * (COINS[p.coin] ?? NaN) * 1000) / 1000;

const onlyNames = (list: Defenses[DefenseId]) => (list ?? []).filter((x) => typeof x === "string");

function itemFields(d: ItemData | null): ItemFields {
  if (!d) return NEW_ITEM;
  const range = /^(\d+)(?:\/(\d+))?$/.exec(d.weapon?.range ?? "");
  const b = d.bonuses ?? {};
  return {
    shape: d.weapon ? "weapon" : d.armor ? "armor" : "gear", type: d.type, price: priceOf(d.value), weight: decimal(d.weight), rarity: d.rarity ?? "",
    attunement: !!d.attunement, wearable: !!d.wearable,
    weapon: d.weapon ? {
      category: d.weapon.category, damage: d.weapon.damage, damageType: d.weapon.damageType, properties: d.weapon.properties, mastery: d.weapon.mastery ?? "",
      normal: range ? Number(range[1]) : null, long: range?.[2] ? Number(range[2]) : null,
    } : null,
    protects: d.weapon && d.armor ? { ac: d.armor.ac } : null,
    armor: d.armor && !d.weapon ? { ac: d.armor.ac, dex: Object.keys(DEX_CAPS).find((k) => DEX_CAPS[k] === d.armor!.dexCap) ?? "", stealth: d.armor.stealthDisadvantage } : null,
    bonuses: Object.fromEntries(ITEM_BONUS_IDS.map((k) => [k, b[k] ?? 0])) as ItemFields["bonuses"],
    setScores: { ...NEW_ITEM.setScores, ...b.setScores }, addScores: { ...NEW_ITEM.addScores, ...b.addScores }, walk: b.walk ?? null,
    defenses: Object.fromEntries(DEFENSE_IDS.map((k) => [k, onlyNames(d.defenses?.[k])])) as ItemFields["defenses"],
  };
}

type ItemBefore = Before<ItemFields, ItemData>;

function weaponOf(f: ItemFields, c: Checker, before: ItemBefore): ItemData["weapon"] {
  const w = f.weapon ?? NEW_WEAPON;
  const was = before?.fields.weapon;
  // Un valor que ya estaba guardado vale aunque no esté en la lista
  const one = (field: "category" | "damageType" | "mastery", options: object, optional: boolean) => {
    if (w[field] !== was?.[field] && !(optional && !w[field])) c.oneOf(`weapon.${field}`, w[field], Object.keys(options));
  };
  one("category", WEAPON_CATEGORY_NAMES, false);
  one("mastery", MASTERY_NAMES, true);
  const damage = c.dice("weapon.damage", w.damage, { bare: true, kept: was ? [was.damage] : [] });
  one("damageType", DAMAGE_CODE_NAMES, !damage);
  const properties = c.someOf("weapon.properties", w.properties, Object.keys(WEAPON_PROPERTY_NAMES), was?.properties);
  if (!was && !damage && !properties.length) c.add("weapon.damage", "Escribe su daño o elige alguna propiedad.");

  let range = before?.data.weapon?.range;
  const ranged = hasRange(f.type, properties);
  if (!ranged && !(was && !hasRange(before!.fields.type, was.properties))) range = undefined;
  else if (ranged && (!was || w.normal !== was.normal || w.long !== was.long || !range)) {
    c.int("weapon.normal", w.normal ?? NaN, 1, 10_000);
    if (w.long !== null && !(w.long >= (w.normal ?? 0) && w.long <= 10_000)) c.add("weapon.long", "No puede ser menor que el alcance normal.");
    range = w.long ? `${w.normal}/${w.long}` : `${w.normal}`;
  }
  return { damage, damageType: w.damageType, properties, ...(w.mastery ? { mastery: w.mastery } : {}), category: w.category, ...(range ? { range } : {}) };
}

function armorOf(f: ItemFields, c: Checker, before: ItemBefore): ItemData["armor"] {
  const a = f.armor ?? { ac: NaN, dex: "full", stealth: false };
  const was = before?.data.armor;
  const sameDex = !!was && a.dex === before!.fields.armor?.dex;
  if (a.ac !== was?.ac) c.int("armor.ac", a.ac, 0, 30);
  if (!sameDex) c.oneOf("armor.dex", a.dex, Object.keys(DEX_CAPS));
  const category = ARMOR_CATEGORIES[f.type] ?? was?.category ?? "shield";
  return { ac: a.ac, dexCap: sameDex ? was.dexCap : DEX_CAPS[a.dex] ?? null, stealthDisadvantage: a.stealth, category };
}

// Un arma que también protege cuenta como escudo
function protectionOf(f: ItemFields, c: Checker, before: ItemBefore): ItemData["armor"] {
  if (!f.protects) return undefined;
  const was = before?.fields.protects ? before.data.armor : undefined;
  if (f.protects.ac !== was?.ac) c.int("protects.ac", f.protects.ac, 0, 30);
  return { dexCap: null, stealthDisadvantage: false, category: "shield", ...was, ac: f.protects.ac };
}

function bonusesOf(f: ItemFields, c: Checker, before: ItemBefore): ItemBonuses | undefined {
  const was = before?.fields;
  const out: ItemBonuses = {};
  // Un número borrado es que no hay bonificador
  for (const id of ITEM_BONUS_IDS) {
    const v = f.bonuses[id];
    if (!v) continue;
    if (v !== was?.bonuses[id]) c.int(`bonuses.${id}`, v, -10, 10);
    out[id] = v;
  }
  for (const [field, min, max] of [["setScores", 1, 30], ["addScores", -10, 10]] as const) {
    const scores = ABILITIES.flatMap((a) => {
      const v = f[field][a];
      if (v === null || Number.isNaN(v) || (v === 0 && field === "addScores")) return [];
      if (v !== was?.[field][a]) c.int(`${field}.${a}`, v, min, max);
      return [[a, v] as const];
    });
    if (scores.length) out[field] = Object.fromEntries(scores);
  }
  if (f.walk) {
    if (f.walk !== was?.walk) c.int("walk", f.walk, 5, 1000);
    out.walk = f.walk;
  }
  return Object.keys(out).length ? out : undefined;
}

function defensesOf(f: ItemFields, c: Checker, before: ItemBefore): Defenses | undefined {
  const out: Defenses = {};
  for (const id of DEFENSE_IDS) {
    const was = before?.data.defenses?.[id] ?? [];
    const options = Object.keys(id === "conditionImmune" ? CONDITION_NAMES : DAMAGE_TYPE_NAMES);
    const names = c.someOf(`defenses.${id}`, f.defenses[id], options, onlyNames(was));
    // Una elección («frío o fuego») no se enseña: se queda donde estaba
    const list = [...was.filter((x) => typeof x !== "string" || names.includes(x)), ...names.filter((n) => !was.includes(n))];
    if (list.length) out[id] = list;
  }
  return Object.keys(out).length ? out : undefined;
}

export const itemForm = defineForm<"item", ItemFields>("item", {
  read: readItem,
  fields: itemFields,
  groups: [
    { uses: ["shape", "type"], writes: ["type"], build: (f, c, before) => {
      if (!(before && f.type === before.fields.type && f.shape === before.fields.shape)) c.oneOf("type", f.type, ITEM_TYPES[f.shape]);
      return { type: f.type };
    } },
    { uses: ["price"], writes: ["value"], build: ({ price }, c) => {
      const value = priceValue(price);
      if (!Object.hasOwn(COINS, price.coin)) c.add("price.coin", "Elige una de las opciones.");
      else if (!Number.isInteger(value)) c.add("price.amount", "Escribe un precio válido, como 15 o 0,5.");
      return { value };
    } },
    { uses: ["weight"], writes: ["weight"], build: (f, c) => {
      const weight = parseDecimal(f.weight);
      if (Number.isNaN(weight)) c.add("weight", "Escribe un peso válido, como 3 o 0,25.");
      return { weight };
    } },
    { uses: ["shape", "type", "weapon"], writes: ["weapon"], build: (f, c, before) => ({ weapon: f.shape === "weapon" ? weaponOf(f, c, before) : undefined }) },
    { uses: ["shape", "type", "armor", "protects"], writes: ["armor"], build: (f, c, before) => ({ armor: f.shape === "armor" ? armorOf(f, c, before) : f.shape === "weapon" ? protectionOf(f, c, before) : undefined }) },
    { uses: ["attunement"], writes: ["attunement"], build: (f) => ({ attunement: f.attunement || undefined }) },
    { uses: ["wearable"], writes: ["wearable"], build: (f) => ({ wearable: f.wearable || undefined }) },
    { uses: ["rarity", "bonuses", "setScores", "addScores", "walk"], writes: ["rarity", "bonuses"], build: (f, c, before) => {
      if (f.rarity && f.rarity !== before?.fields.rarity) c.oneOf("rarity", f.rarity, Object.keys(RARITY_NAMES));
      const bonuses = bonusesOf(f, c, before);
      // Con efectos y sin rareza, la ficha lo tomaría por un objeto normal que se puede mejorar
      return { bonuses, rarity: f.rarity || (bonuses ? "common" : undefined) };
    } },
    { uses: ["defenses"], writes: ["defenses"], build: (f, c, before) => ({ defenses: defensesOf(f, c, before) }) },
  ],
});
