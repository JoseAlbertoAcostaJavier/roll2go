// Ataques de la ficha (spec §4.2): armas equipadas y ataque sin armas. Sin bonificadores mágicos.
import { damageTypeId, damageTypeName, masteryName, rangeMetersText, weaponCategoryName, weaponPropertyName } from "@/lib/rules/dnd2024/sheet/labels";
import type { Ability, ItemData } from "@/lib/rules/types";

export type Attack = {
  name: string;
  bonus: number;
  damage: string;
  /** En español. */
  damageType: string;
  /** Notas de la tabla: categoría, propiedades, maestría (si la tiene) y alcance de distancia («Sencilla, Sutil, Mellar, Alcance 6/18 m»). */
  notes: string;
  /** Nombre de la maestría si el personaje la tiene con esa arma. */
  mastery: string | null;
  kind: "melee" | "ranged";
  /** Alcance en metros: "1,5 m", "3 m" (Alcance), "6/18 m" (distancia) o "1,5 m · 6/18 m" (arrojadiza); "—" si no se sabe. */
  range: string;
  /** Clave inglesa en minúsculas del tipo de daño ("slashing"). */
  damageTypeId: string;
  /** Línea del inventario de la que sale el arma (no el ataque sin armas). */
  lineId?: string;
  /** Otra forma de usar la misma arma: lanzada, con la otra mano o, si es versátil, a dos manos. */
  variant?: "thrown" | "offhand" | "twoHanded";
  /** Solo de paso entre `weaponAttack` y `weaponAttacks`: el daño a dos manos de un arma versátil. */
  twoHandedDamage?: string;
};

export const UNARMED_NAME = "Ataque sin armas";
const FINESSE = "F";
const LIGHT = "L";
const VERSATILE = "V";
const RANGED_TYPE = "R";
const MELEE_TYPE = "M";
const REACH = "R";
const THROWN = "T";
const MARTIAL = "martial";
const MELEE_REACH = "1,5 m";

// Competencia por propiedad (Pícaro y Monje de 2024): «Martial weapons that have the Finesse or Light property»
const PROPERTY_PROFICIENCY = /^martial weapons that have the (.+) propert(?:y|ies)$/;
const PROPERTY_CODES: Record<string, string> = {
  ammunition: "A", finesse: FINESSE, heavy: "H", light: LIGHT, loading: "LD", reach: "R", special: "S",
  thrown: "T", "two-handed": "2H", versatile: VERSATILE,
};

// "1d8" + 3 → "1d8+3"; con modificador 0 solo el dado
const withMod = (dice: string, mod: number) => (mod === 0 ? dice : `${dice}${mod > 0 ? "+" : "-"}${Math.abs(mod)}`);
// Versátil a dos manos: el dado siguiente (1d8 → 1d10), como todas las armas versátiles del reglamento 2024
const versatileDie = (dice: string) => {
  const m = /^(\d+)d(\d+)$/.exec(dice);
  return m && Number(m[2]) < 12 ? `${m[1]}d${Number(m[2]) + 2}` : null;
};

// "1d8" → 8; null si no es un dado simple
const dieFaces = (dice: string) => {
  const m = /^\d+d(\d+)$/.exec(dice);
  return m ? Number(m[1]) : null;
};
// El dado de más caras de los dos (el del arma si no se pueden comparar)
const largerDie = (dice: string, other: string) => ((dieFaces(other) ?? 0) > (dieFaces(dice) ?? Infinity) ? other : dice);

/** Competencia con un arma: por su categoría (`simple`/`martial`), por el arma concreta (nombre o clave) o, en las
 *  marciales, por tener alguna de las propiedades que nombra la competencia. */
export function weaponProficient(weapon: ItemData, names: string[], proficiencies: string[]): boolean {
  const list = proficiencies.map((p) => p.trim().toLowerCase());
  const category = weapon.weapon?.category.toLowerCase();
  // Una «Espada larga +1» es una espada larga
  const named = names.some((n) => list.includes(n.toLowerCase().replace(/ \+[123]$/, "")));
  if ((!!category && list.includes(category)) || named) return true;
  if (category !== MARTIAL) return false;
  const properties = weapon.weapon?.properties ?? [];
  return list.some((p) => {
    const m = PROPERTY_PROFICIENCY.exec(p);
    if (!m) return false;
    const wanted = m[1].split(/,|\bor\b|\band\b/).map((n) => PROPERTY_CODES[n.trim()]).filter(Boolean);
    return wanted.some((code) => properties.includes(code));
  });
}

/** Arma de monje: cuerpo a cuerpo y sencilla, o marcial con la propiedad Ligera. */
export function isMonkWeapon(weapon: ItemData): boolean {
  const w = weapon.weapon;
  if (!w || weapon.type !== MELEE_TYPE) return false;
  const category = w.category.toLowerCase();
  return category === "simple" || (category === MARTIAL && w.properties.includes(LIGHT));
}

export function attackRange(weapon: ItemData, ranged: boolean): string {
  const properties = weapon.weapon?.properties ?? [];
  const thrown = weapon.weapon?.range ? rangeMetersText(weapon.weapon.range) : null;
  if (ranged) return thrown ?? "—";
  const reach = properties.includes(REACH) ? "3 m" : MELEE_REACH;
  return properties.includes(THROWN) && thrown ? `${reach} · ${thrown}` : reach;
}

/** Característica del ataque: FUE cuerpo a cuerpo, DES a distancia; la mejor de ambas si es sutil o va con Artes marciales. */
export function attackAbility(weapon: ItemData, mods: Record<Ability, number>, martialArtsDie: string | null = null): Ability {
  const best = weapon.weapon?.properties.includes(FINESSE) || (martialArtsDie && isMonkWeapon(weapon));
  return best ? (mods.dex > mods.str ? "dex" : "str") : weapon.type === RANGED_TYPE ? "dex" : "str";
}

export function weaponAttack(
  weapon: ItemData & { name: string },
  mods: Record<Ability, number>,
  profBonus: number,
  proficient: boolean,
  mastery: boolean,
  martialArtsDie: string | null = null,
  magic: { attack?: number; damage?: number } = {},
): Attack {
  const w = weapon.weapon;
  const properties = w?.properties ?? [];
  // Artes marciales del Monje con un arma de monje: la mejor de FUE y DES y el dado mayor
  const martialArts = martialArtsDie && isMonkWeapon(weapon) ? martialArtsDie : null;
  const mod = mods[attackAbility(weapon, mods, martialArtsDie)];
  const die = (dice: string) => (martialArts ? largerDie(dice, martialArts) : dice);
  const damageMod = mod + (magic.damage ?? 0);
  const damage = w?.damage ? withMod(die(w.damage), damageMod) : "";
  const twoHanded = w && properties.includes(VERSATILE) ? versatileDie(w.damage) : null;
  const masteryLabel = mastery && w?.mastery ? masteryName(w.mastery) : null;
  const notes = [
    ...(w?.category ? [weaponCategoryName(w.category)] : []), ...properties.map(weaponPropertyName),
    ...(masteryLabel ? [masteryLabel] : []), ...(w?.range ? [`Alcance ${rangeMetersText(w.range)}`] : []),
  ].join(", ");
  return {
    name: weapon.name,
    bonus: mod + (proficient ? profBonus : 0) + (magic.attack ?? 0),
    damage,
    damageType: w ? damageTypeName(w.damageType) : "",
    notes,
    mastery: masteryLabel,
    kind: weapon.type === RANGED_TYPE ? "ranged" : "melee",
    range: attackRange(weapon, weapon.type === RANGED_TYPE),
    damageTypeId: w ? damageTypeId(w.damageType) : "",
    ...(twoHanded ? { twoHandedDamage: withMod(die(twoHanded), damageMod) } : {}),
  };
}

/**
 * Todas las filas de un arma: la normal y sus otras formas de usarla. Un arma versátil sale dos veces, «(1 mano)» y
 * «(2 manos)» con el dado mayor, como la arrojadiza y la de la otra mano; lanzarla o usarla con la otra mano es a una mano.
 */
export function weaponAttacks(base: Attack, weapon: ItemData, magicDamage = 0): Attack[] {
  const { twoHandedDamage, ...plain } = base;
  const variants = attackVariants(plain, weapon, magicDamage);
  if (!twoHandedDamage) return [plain, ...variants];
  return [
    { ...plain, name: `${plain.name} (1 mano)` },
    { ...plain, name: `${plain.name} (2 manos)`, damage: twoHandedDamage, variant: "twoHanded" },
    ...variants,
  ];
}

/**
 * Otras formas de usar un arma cuerpo a cuerpo: lanzarla (arrojadiza, con su alcance a distancia) y atacar con la otra mano
 * (ligera, como acción adicional: el modificador positivo no se suma al daño, uno negativo sí; el bonificador mágico siempre).
 */
export function attackVariants(base: Attack, weapon: ItemData, magicDamage = 0): Attack[] {
  if (weapon.type === RANGED_TYPE) return [];
  const properties = weapon.weapon?.properties ?? [];
  const out: Attack[] = [];
  if (properties.includes(THROWN)) {
    out.push({ ...base, name: `${base.name} (arrojadiza)`, kind: "ranged", range: attackRange(weapon, true), variant: "thrown" });
  }
  if (properties.includes(LIGHT)) {
    const m = /^(.*?)([+-]\d+)?$/.exec(base.damage)!;
    const damage = withMod(m[1], Math.min(Number(m[2] ?? 0) - magicDamage, 0) + magicDamage);
    out.push({ ...base, name: `${base.name} (otra mano)`, damage, notes: ["Acción adicional", base.notes].filter(Boolean).join(", "), variant: "offhand" });
  }
  return out;
}

/** Sin armas: 1 + FUE contundente. Con `martialArtsDie` (Monje), ese dado y la mejor de FUE y DES. */
export function unarmedAttack(
  mods: Record<Ability, number>, profBonus: number, martialArtsDie: string | null, extra: { attack?: number; damage?: number } = {},
): Attack {
  const more = extra.damage ?? 0;
  const mod = martialArtsDie ? Math.max(mods.str, mods.dex) : mods.str;
  return {
    name: UNARMED_NAME,
    bonus: mod + profBonus + (extra.attack ?? 0),
    damage: martialArtsDie ? withMod(martialArtsDie, mod + more) : String(Math.max(0, 1 + mod + more)),
    damageType: damageTypeName("B"),
    notes: "",
    mastery: null,
    kind: "melee",
    range: MELEE_REACH,
    damageTypeId: damageTypeId("B"),
  };
}
