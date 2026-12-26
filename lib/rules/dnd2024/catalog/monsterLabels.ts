// Nombres en español de los datos cortos de una criatura (tipo, tamaño, alineamiento, desafío…). Módulo puro y sin `es.json`.
import { creatureTypeName } from "@/lib/rules/dnd2024/optionFilters";
import { CONDITION_NAMES, DAMAGE_TYPE_NAMES } from "@/lib/rules/dnd2024/sheet/labels";

export type MonsterCategory = "monster" | "beast" | "npc";
export const MONSTER_CATEGORIES: Record<MonsterCategory, string> = { monster: "Monstruo", beast: "Bestia", npc: "PNJ" };

/** Tipos de una criatura; las invocaciones que eligen llevan varios («celestial/fiend»). */
export const monsterTypes = (type: string) => type.split("/").filter((t) => t && t !== "special");

/** Categoría a partir del tipo: los humanoides son PNJ (así los reúne el Manual de Monstruos de 2024). */
export function monsterCategory(type: string): MonsterCategory {
  return type === "humanoid" ? "npc" : type === "beast" ? "beast" : "monster";
}

export const monsterTypeLabel = (type: string) => monsterTypes(type).map(creatureTypeName).join(" o ") || "Especial";

export const SIZES: Record<string, string> = { T: "Diminuto", S: "Pequeño", M: "Mediano", L: "Grande", H: "Enorme", G: "Gargantuesco" };
const FEMININE = new Set(["aberration", "beast", "monstrosity", "plant"]);

/** Tamaño concordado con el tipo: «Mediano», «Pequeña o Mediana». */
export function monsterSizeLabel(sizes: string[], type: string): string {
  return sizes.map((s) => {
    const name = SIZES[s] ?? s;
    return FEMININE.has(type) ? name.replace(/o$/, "a") : name;
  }).join(" o ");
}

const ALIGNMENTS: Record<string, string> = {
  U: "Sin alineamiento", A: "Cualquier alineamiento", N: "Neutral", LG: "Legal bueno", LN: "Legal neutral", LE: "Legal malvado",
  NG: "Neutral bueno", NE: "Neutral malvado", CG: "Caótico bueno", CN: "Caótico neutral", CE: "Caótico malvado",
  G: "Bueno", E: "Malvado", L: "Legal", C: "Caótico",
  // Combinaciones de ejes de 5etools («L NX C E»: cualquiera de los tres en el primer eje)
  LNXCE: "Cualquier alineamiento malvado", LNXCNYE: "Cualquier alineamiento no bueno", NXCGNYE: "Cualquier alineamiento no legal",
};
export const alignmentLabel = (a: string[]) => (a.length ? (ALIGNMENTS[a.join("")] ?? a.join(" ")) : "—");

const TAGS: Record<string, string> = {
  human: "humano", "any race": "cualquier especie", any: "cualquiera", demon: "demonio", devil: "diablo", elf: "elfo", dwarf: "enano", orc: "orco",
  halfling: "mediano", gnome: "gnomo", "half-elf": "semielfo", goblinoid: "goblinoide", chromatic: "cromático", metallic: "metálico", gem: "gema",
  dinosaur: "dinosaurio", titan: "titán", shapechanger: "cambiaformas", lycanthrope: "licántropo", wizard: "mago", warlock: "brujo", cleric: "clérigo",
  sorcerer: "hechicero", druid: "druida", bard: "bardo", paladin: "paladín", genie: "genio", beholder: "contemplador", angel: "ángel",
  "mind flayer": "azotamentes", ogre: "ogro", cattle: "ganado", warforged: "forjado",
};
export const monsterTagLabel = (tag: string) => TAGS[tag.toLowerCase()] ?? tag;

/** Valores de desafío en orden, para los desplegables. */
export const CHALLENGE_RATINGS = ["0", "1/8", "1/4", "1/2", ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
/** Posición del desafío en la escala; -1 si la criatura no tiene (invocaciones). */
export const crRank = (cr: string) => CHALLENGE_RATINGS.indexOf(cr);
export const crLabel = (cr: string) => (crRank(cr) < 0 ? "—" : cr);

// Puntos de experiencia por valor de desafío, en el mismo orden
const XP = [
  10, 25, 50, 100, 200, 450, 700, 1100, 1800, 2300, 2900, 3900, 5000, 5900, 7200, 8400, 10000, 11500, 13000, 15000, 18000, 20000, 22000, 25000,
  33000, 41000, 50000, 62000, 75000, 90000, 105000, 120000, 135000, 155000,
];
export const xpForCr = (cr: string): number | null => XP[crRank(cr)] ?? null;

const SPEEDS: Record<string, string> = { burrow: "excavar", climb: "trepar", fly: "volar", swim: "nadar" };
/** «30 pies, volar 60 pies». */
export function speedLabel(speed: Record<string, number>): string {
  const { walk = 0, ...rest } = speed;
  return [`${walk} pies`, ...Object.entries(rest).map(([k, feet]) => `${SPEEDS[k] ?? k} ${feet} pies`)].join(", ");
}

const feet = (text: string) => text.replace(/(\d+) ?(?:ft\.?|feet)(?=\W|$)/gi, "$1 pies");
const SENSES: [RegExp, string][] = [
  [/darkvision/i, "visión en la oscuridad"], [/blindsight/i, "vista ciega"], [/tremorsense/i, "sentido de la vibración"],
  [/truesight/i, "visión verdadera"], [/\(blind beyond this radius\)/i, "(ciego más allá de ese radio)"],
];
export function senseLabel(sense: string): string {
  return SENSES.reduce((s, [re, es]) => s.replace(re, es), feet(sense));
}

const LANGUAGES: Record<string, string> = {
  common: "común", "common sign language": "lengua de signos común", draconic: "dracónico", dwarvish: "enano", elvish: "élfico", giant: "gigante",
  gnomish: "gnomo", goblin: "goblin", halfling: "mediano", orc: "orco", abyssal: "abisal", celestial: "celestial",
  "deep speech": "habla de las profundidades", druidic: "druídico", infernal: "infernal", primordial: "primordial", sylvan: "silvano",
  "thieves' cant": "jerga de ladrones", undercommon: "infracomún", aquan: "acuano", auran: "aurano", ignan: "ígneo", terran: "terrano",
  all: "todos", "any one language (usually common)": "uno cualquiera (normalmente común)", "any languages it knew in life": "los que sabía en vida",
  "the languages it knew in life": "los que sabía en vida", "common plus one other language": "común y otro idioma",
  "common plus two other languages": "común y otros dos idiomas", "common plus three other languages": "común y otros tres idiomas",
  "common plus five other languages": "común y otros cinco idiomas",
};
const languageName = (l: string) => LANGUAGES[l.trim().toLowerCase()] ?? l.trim();
/** Idioma en español; las frases que no se conocen se dejan tal cual. */
export function languageLabel(text: string): string {
  const l = text.trim();
  const telepathy = /^telepathy (\d+) ?(?:ft\.?|feet)$/i.exec(l);
  if (telepathy) return `telepatía ${telepathy[1]} pies`;
  const understands = /^understands ([\w' ]+) but can(?:'t|not) speak(?: it| them)?$/i.exec(l);
  if (understands) return `entiende ${understands[1].split(" and ").map(languageName).join(" y ")}, pero no habla`;
  return languageName(l);
}

export const damageLabel = (t: string) => (DAMAGE_TYPE_NAMES[t.toLowerCase()] ?? t).toLowerCase();
export function conditionLabel(c: string): string {
  const id = c.split("|")[0].toLowerCase();
  return (CONDITION_NAMES[id] ?? id).toLowerCase();
}

export const HABITATS: Record<string, string> = {
  any: "cualquiera", arctic: "ártico", coastal: "costa", desert: "desierto", forest: "bosque", grassland: "pradera", hill: "colinas",
  mountain: "montaña", swamp: "pantano", underdark: "Infraoscuridad", underwater: "bajo el agua", urban: "urbano",
};
const PLANES: Record<string, string> = {
  feywild: "Feywild", shadowfell: "Shadowfell", abyss: "Abismo", "nine hells": "Nueve Infiernos", lower: "Planos Inferiores",
  upper: "Planos Superiores", limbo: "Limbo", fire: "Plano del Fuego", air: "Plano del Aire", earth: "Plano de la Tierra",
  water: "Plano del Agua", elemental: "Planos Elementales", "elemental chaos": "Caos Elemental", astral: "Plano Astral",
  ethereal: "Plano Etéreo", acheron: "Aqueronte", mechanus: "Mechanus", gehenna: "Gehena",
};
export function habitatLabel(h: string): string {
  const plane = /^planar, (.+)$/.exec(h)?.[1];
  if (!plane) return HABITATS[h] ?? h;
  return PLANES[plane] ?? plane.replace(/\b\w/g, (c) => c.toUpperCase());
}
