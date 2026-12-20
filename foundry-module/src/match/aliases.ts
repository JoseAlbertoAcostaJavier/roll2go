// Entradas del Manual que el SRD 5.2 y dnd5e llaman de otra forma. Nombres normalizados (ver `normalize`). La lista sale de
// comparar el catálogo con los compendios de dnd5e 6.1.

const SPELLS: Record<string, string> = {
  "bigby's hand": "arcane hand", "drawmij's instant summons": "instant summons", "evard's black tentacles": "black tentacles",
  "leomund's secret chest": "secret chest", "leomund's tiny hut": "tiny hut", "melf's acid arrow": "acid arrow",
  "mordenkainen's faithful hound": "faithful hound", "mordenkainen's magnificent mansion": "magnificent mansion",
  "mordenkainen's private sanctum": "private sanctum", "mordenkainen's sword": "arcane sword", "nystul's magic aura": "arcanist's magic aura",
  "otiluke's freezing sphere": "freezing sphere", "otiluke's resilient sphere": "resilient sphere",
  "otto's irresistible dance": "irresistible dance", "rary's telepathic bond": "telepathic bond", "tasha's hideous laughter": "hideous laughter",
  "tenser's floating disk": "floating disk",
};

const ITEMS: Record<string, string> = {
  "arrow": "arrows", "arrows (20)": "arrows", "bolt": "bolts", "bolts (20)": "bolts", "firearm bullet": "bullets, firearm",
  "firearm bullets (10)": "bullets, firearm", "sling bullet": "bullets, sling", "sling bullets (20)": "bullets, sling", "needle": "needles",
  "needles (50)": "needles", "basic poison": "poison, basic", "crossbow bolt case": "case, crossbow bolt", "dice set": "dice",
  "dragonchess set": "dragonchess", "three-dragon ante set": "three-dragon ante", "glass bottle": "bottle, glass", "iron pot": "pot, iron",
  "iron spike": "spikes, iron", "iron spikes": "spikes, iron", "portable ram": "ram, portable", "traveler's clothes": "clothes, traveler's",
};

const FEATS: Record<string, string> = {
  "magic initiate; cleric": "magic initiate", "magic initiate; druid": "magic initiate", "magic initiate; wizard": "magic initiate",
};

const GIANTS: Record<string, string> = {
  cloud: "cloud's jaunt", fire: "fire's burn", frost: "frost's chill", hill: "hill's tumble", stone: "stone's endurance", storm: "storm's thunder",
};

function lineage(name: string): string {
  const dragon = /^dragonborn \((\w+)\)$/.exec(name);
  if (dragon) return `${dragon[1]} dragon ancestor`;
  const giant = /^(\w+) giant ancestry$/.exec(name);
  if (giant && GIANTS[giant[1]]) return `${GIANTS[giant[1]]} (${giant[1]} giant)`;
  return name.replace(/^(abyssal|chthonic|infernal) legacy$/, "$1");
}

// Opciones elegidas de un rasgo, por la clave de Roll2Go
const CHOICES: Record<string, string> = {
  "classFeature:protector|cleric": "divine order: protector", "classFeature:thaumaturge|cleric": "divine order: thaumaturge",
  "classFeature:divine strike|cleric": "blessed strikes: divine strike",
  "classFeature:potent spellcasting|cleric": "blessed strikes: potent spellcasting",
  "classFeature:magician|druid": "primal order: magician", "classFeature:warden|druid": "primal order: warden",
  "classFeature:primal strike|druid": "elemental fury: primal strike",
  "classFeature:potent spellcasting|druid": "elemental fury: potent spellcasting",
};

/** Minúsculas, apóstrofos rectos y sin espacios de más. */
export const normalize = (name: string): string => name.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim();

const TABLES: Record<string, Record<string, string>> = { spell: SPELLS, item: ITEMS, feat: FEATS };

/** Nombre con que se busca en los compendios una entrada de este tipo. */
export function compendiumName(kind: string, name: string): string {
  const n = normalize(name);
  return kind === "lineage" ? lineage(n) : (TABLES[kind]?.[n] ?? n);
}

/** Nombre en los compendios de una opción elegida; null si no tiene documento propio. */
export function choiceName(key: string): string | null {
  const affinity = /^option:elemental-affinity:(\w+)$/.exec(key);
  if (affinity) return `elemental affinity: ${affinity[1]}`;
  return CHOICES[key.split("|").slice(0, 2).join("|")] ?? null;
}

/** Unidades de un objeto que el Manual vende por lotes: «Arrows (20)» → 20. */
export const bundleSize = (name: string): number => Number(/^(?:arrows|bolts|firearm bullets|sling bullets|needles) \((\d+)\)$/.exec(normalize(name))?.[1] ?? 1);
