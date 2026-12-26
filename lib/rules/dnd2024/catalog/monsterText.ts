// Rasgos y acciones de una criatura listos para mostrar. El catálogo los guarda en inglés: aquí se traducen los nombres más
// comunes y las frases con fórmula fija (ataques, multiataque, lanzamiento de conjuros y los rasgos más repetidos); lo demás
// se deja en inglés y se marca. Solo para el servidor (los nombres de los conjuros cargan `es.json`).
import es from "@/lib/rules/i18n/es.json";
import { inlineTags } from "@/lib/rules/import/toBbcode";
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import type { Ability, MonsterBlock } from "@/lib/rules/types";
import { bbcodeToText } from "@/lib/utils/bbcode";

export type MonsterBlockView = {
  name: string;
  /** Nombre en inglés, si algún texto sin traducir de la criatura lo menciona. */
  original: string | null;
  text: string;
  translated: boolean;
};

const NAMES: Record<string, string> = {
  Multiattack: "Ataque múltiple", Bite: "Mordisco", Bites: "Mordiscos", Claw: "Garra", Claws: "Garras", Slam: "Golpe", Rend: "Desgarrar", Tail: "Cola",
  Talons: "Garras de ave", Beak: "Pico", Gore: "Cornada", Hooves: "Cascos", Ram: "Embestida", Fist: "Puño", Sting: "Aguijón", Stomp: "Pisotón",
  Tentacle: "Tentáculo", Tentacles: "Tentáculos", Pincer: "Pinza", Pseudopod: "Pseudópodo", Constrict: "Constreñir", Swallow: "Engullir",
  Rock: "Roca", "Unarmed Strike": "Ataque sin armas", Dagger: "Daga", Shortsword: "Espada corta", Longsword: "Espada larga", Scimitar: "Cimitarra",
  Spear: "Lanza", Javelin: "Jabalina", Rapier: "Estoque", Club: "Garrote", Greatclub: "Gran garrote", Greatsword: "Espadón", Greataxe: "Gran hacha",
  Battleaxe: "Hacha de batalla", Mace: "Maza", Quarterstaff: "Bastón", Longbow: "Arco largo", Shortbow: "Arco corto", "Heavy Crossbow": "Ballesta pesada",
  "Light Crossbow": "Ballesta ligera", "Hand Crossbow": "Ballesta de mano", Pistol: "Pistola", "Magic Resistance": "Resistencia mágica",
  "Legendary Resistance": "Resistencia legendaria", Amphibious: "Anfibio", "Spider Climb": "Trepar cual arácnido", Regeneration: "Regeneración",
  "Unusual Nature": "Naturaleza inusual", "Pack Tactics": "Tácticas de manada", "Siege Monster": "Monstruo de asedio",
  "Sunlight Sensitivity": "Sensibilidad a la luz solar", "Change Shape": "Cambiar de forma", "Shape-Shift": "Cambiar de forma", Shapechanger: "Cambiaformas",
  Parry: "Parada", "Incorporeal Movement": "Movimiento incorpóreo", Pounce: "Abalanzarse", Teleport: "Teletransporte", Attack: "Ataque",
  "Immutable Form": "Forma inmutable", "Fey Ancestry": "Linaje feérico", Flyby: "Vuelo esquivo", "Special Equipment": "Equipo especial",
  "Cast a Spell": "Lanzar un conjuro", Spellcasting: "Lanzamiento de conjuros", "Innate Spellcasting": "Lanzamiento de conjuros innato", Evasion: "Evasión",
  Mimicry: "Mimetismo", "Magic Weapons": "Armas mágicas", "Arcane Burst": "Estallido arcano", Illumination: "Iluminación", "False Appearance": "Falsa apariencia",
  "Breath Weapon": "Arma de aliento", Amorphous: "Amorfo", Charge: "Carga", Swarm: "Enjambre", "Devil's Sight": "Vista del diablo",
  "Fire Breath": "Aliento de fuego", "Cold Breath": "Aliento de frío", "Acid Breath": "Aliento ácido", "Lightning Breath": "Aliento de relámpago",
  "Poison Breath": "Aliento venenoso", "Shadow Stealth": "Sigilo sombrío", "Wing Attack": "Ataque con las alas", "Tail Attack": "Ataque con la cola",
  "Undead Fortitude": "Fortaleza de no muerto", "Web Walker": "Caminar por telarañas", "Death Burst": "Estallido mortal", "Nimble Escape": "Huida ágil",
  Tunneler: "Tunelador", "Hold Breath": "Contener la respiración", "Cunning Action": "Acción astuta", "Standing Leap": "Salto sin carrerilla",
  "Turn Resistance": "Resistencia a ser expulsado", Move: "Moverse", "Death Throes": "Estertores", "Demonic Restoration": "Restauración demoníaca",
  "Diabolical Restoration": "Restauración diabólica", "Uncanny Dodge": "Esquiva asombrosa", "Frightful Presence": "Presencia aterradora",
  "Life Drain": "Drenar vida", Rejuvenation: "Rejuvenecimiento", "Water Breathing": "Respirar agua", "Mind Blast": "Explosión mental", Detect: "Detectar",
  Aggressive: "Agresivo", "Keen Hearing and Sight": "Oído y vista agudos", "Keen Hearing and Smell": "Oído y olfato agudos", "Keen Smell": "Olfato agudo",
  "Keen Sight": "Vista aguda", Leap: "Salto", Stench: "Hedor", "Ethereal Sight": "Vista etérea", Rampage: "Desenfreno", "Paralyzing Touch": "Toque paralizante",
  "Blood Frenzy": "Frenesí sangriento", "Sneak Attack": "Ataque furtivo", "Ice Walk": "Caminar sobre hielo", "Fire Aura": "Aura de fuego", Berserk: "Furia ciega",
  "Lightning Absorption": "Absorción de relámpagos", Possession: "Posesión", "Hurl Flame": "Lanzar llama", Invisibility: "Invisibilidad",
  "Protective Magic": "Magia protectora", "Misty Step": "Paso brumoso",
};

const NOTES: [RegExp, string][] = [
  [/\((\d)\/Day\)/i, "($1/día)"], [/\((\d)\/Day, or (\d)\/Day in (?:Lair|Domain)\)/i, "($1/día, o $2/día en su guarida)"], [/\((\d)\/Turn\)/i, "($1/turno)"],
  [/\(Costs (\d) Actions\)/i, "(cuesta $1 acciones)"], [/\(Recharges after a Short or Long Rest\)/i, "(se recupera tras un descanso corto o largo)"],
  [/\(Recharges after a Short Rest\)/i, "(se recupera tras un descanso corto)"], [/\(Recharges after a Long Rest\)/i, "(se recupera tras un descanso largo)"],
  [/\(Cantrip\)/i, "(truco)"],
];

// «Bite (3/Day)» → ["Bite", "(3/Day)"]
function splitName(name: string): [string, string] {
  const i = name.indexOf("(");
  return i < 0 ? [name.trim(), ""] : [name.slice(0, i).trim(), name.slice(i).trim()];
}
const baseName = (name: string) => splitName(bbcodeToText(inlineTags(name)))[0];
const nameEs = (name: string) => NAMES[name] ?? name;

export function monsterBlockName(name: string): string {
  const [base, notes] = splitName(bbcodeToText(inlineTags(name)));
  return [nameEs(base), NOTES.reduce((s, [re, to]) => s.replace(re, to), notes)].filter(Boolean).join(" ");
}

const ROLLS: Record<string, string> = { m: "cuerpo a cuerpo", r: "a distancia", "m,r": "cuerpo a cuerpo o a distancia" };

/* Las criaturas importadas antes de que el importador conociera las etiquetas de 2024 guardan «m [b]+4[/b]» y
   «dex [b]CD 21[/b], …  59 (…) Fire damage.  Half damage.»: se reconstruye lo que falta. Lo ya bien importado no cambia. */
function repair(text: string): string {
  return text
    .replace(/^(m,r|m|r) (?=\[b\])/, (_, t: string) => `Ataque ${ROLLS[t]}: `)
    .replace(/(^|[^\w:] )(str|dex|con|int|wis|cha) (\[b\]CD \d+\[\/b\])([^]*)$/, (_, before: string, a: Ability, dc: string, rest: string) =>
      `${before}Salvación de ${ABILITY_NAMES[a]}: ${dc}${rest.replace(/ {2}(?=Half damage)/, " Éxito: ").replace(/([.:]) {2}(?=\S)/, "$1 Fallo: ")}`)
    .replace(/ {2,}/g, " ");
}

const DAMAGE: Record<string, string> = {
  acid: "de ácido", bludgeoning: "contundente", cold: "de frío", fire: "de fuego", force: "de fuerza", lightning: "de relámpago", necrotic: "necrótico",
  piercing: "perforante", poison: "de veneno", psychic: "psíquico", radiant: "radiante", slashing: "cortante", thunder: "de trueno",
};
const TYPE = Object.keys(DAMAGE).join("|");
const AMOUNT = String.raw`\d+(?: \(\[b\][^\[]+\[\/b\]\))?`;
// Solo si el daño cierra la frase, para no dejarla a medio traducir
const HIT = new RegExp(String.raw`((?:Impacto|Fallo): )(${AMOUNT} (?:${TYPE}) damage(?:,? plus ${AMOUNT} (?:${TYPE}) damage)*)(?=\.|$)`, "gi");
const ONE_DAMAGE = new RegExp(String.raw`(${TYPE}) damage`, "gi");

// Alcance y objetivo de un ataque: «reach 5 ft. or range 20/60 ft., one target.»
const attackReach = (s: string) => s
  .replace(/(\d) ?(?:ft\.?|feet)(?=,| or\b)/gi, "$1 pies").replace(/(\d) ?(?:ft|feet)\b/gi, "$1 pies")
  .replace(/ to hit\b/, " a impactar").replace(/\breach\b/g, "alcance").replace(/\brange\b/g, "distancia")
  .replace(/ or (?=distancia)/g, " o ").replace(/\bone target\b/g, "un objetivo").replace(/\bone creature\b/g, "una criatura");

function attack(text: string): string {
  return text
    .replace(/^Ataque[^:]*: [^]*?(?=Impacto:|$)/, attackReach)
    .replace(HIT, (_, label: string, damage: string) =>
      label + damage.replace(ONE_DAMAGE, (_m, t: string) => `de daño ${DAMAGE[t.toLowerCase()]}`).replace(/,? plus /g, " más "))
    .replace(/Éxito: Half damage( only)?\./g, "Éxito: la mitad del daño.");
}

const COUNTS: Record<string, string> = { one: "un", two: "dos", three: "tres", four: "cuatro", five: "cinco", six: "seis", seven: "siete", eight: "ocho" };
/** «The ghoul makes two Bite attacks.» → «Realiza dos ataques de Mordisco.»; null si la frase es más compleja. */
function multiattack(text: string): string | null {
  const any = /^The [^.]+? makes (\w+) attacks, using ([A-Z][\w', -]*?) in any combination\.$/.exec(text);
  if (any && COUNTS[any[1]]) return `Realiza ${COUNTS[any[1]]} ataques con ${any[2].split(/, or |, | or /).map(nameEs).join(" o ")} en cualquier combinación.`;
  const list = /^The [^.]+? makes ([^.]+)\.$/.exec(text)?.[1];
  const parts = list?.split(/, and |, | and /).map((p) => {
    const m = /^(\w+) ([A-Z][\w' -]*?) attacks?$/.exec(p);
    if (!m || !COUNTS[m[1]]) return null;
    return `${COUNTS[m[1]]} ${m[1] === "one" ? "ataque" : "ataques"} de ${m[2].split(" or ").map(nameEs).join(" o ")}`;
  });
  if (!parts?.length || parts.includes(null)) return null;
  return `Realiza ${parts.length > 1 ? `${parts.slice(0, -1).join(", ")} y ${parts.at(-1)}` : parts[0]}.`;
}

// Rasgos muy repetidos, en español solo si su texto es el habitual
const TRAITS: Record<string, [RegExp, string]> = {
  "Magic Resistance": [/^The .+ has advantage on saving throws against spells and other magical effects\.$/i, "Tiene ventaja en las tiradas de salvación contra conjuros y otros efectos mágicos."],
  Amphibious: [/^The .+ can breathe air and water\.$/i, "Puede respirar aire y agua."],
  "Siege Monster": [/^The .+ deals double damage to objects and structures\.$/i, "Inflige el doble de daño a objetos y estructuras."],
  Flyby: [/^The .+ doesn't provoke (?:an )?opportunity attacks? when it flies out of an enemy's reach\.$/i, "No provoca ataques de oportunidad al salir volando del alcance de un enemigo."],
  "Legendary Resistance": [/^If the .+ fails a saving throw, it can choose to succeed instead\.$/i, "Si falla una tirada de salvación, puede elegir superarla."],
  "Spider Climb": [/^The .+ can climb difficult surfaces, including (?:along|upside down on) ceilings, without needing to make an ability check\.$/i, "Puede trepar por superficies difíciles, incluidos los techos, sin hacer pruebas de característica."],
  "Pack Tactics": [/^The .+ has advantage on (?:an )?attack rolls? against a creature if at least one of the .+ allies is within 5 (?:feet|ft\.) of the creature and the ally (?:doesn't have the incapacitated condition|isn't incapacitated)\.$/i,
    "Tiene ventaja en las tiradas de ataque contra una criatura si al menos uno de sus aliados está a 5 pies o menos de ella y no está incapacitado."],
};

const SPELL_HEADER = /^The [^.]+? casts one of the following spells, (requiring no Material components and )?using (\w+) as the spellcasting ability \((?:spell save \[b\]CD (\d+)\[\/b\])(?:, \[b\](\+\d+)\[\/b\] to hit with spell attacks)?\):/;
const ABILITY_BY_NAME = Object.fromEntries((["str:Strength", "dex:Dexterity", "con:Constitution", "int:Intelligence", "wis:Wisdom", "cha:Charisma"])
  .map((p) => p.split(":")).map(([id, name]) => [name, ABILITY_NAMES[id as Ability]]));
const spellcasting = (text: string) => text.replace(SPELL_HEADER, (_, free: string | undefined, ability: string, dc: string, hit?: string) =>
  `Lanza uno de los siguientes conjuros${free ? " sin componentes materiales" : ""} con ${ABILITY_BY_NAME[ability] ?? ability} como característica (CD de salvación [b]${dc}[/b]${hit ? `, [b]${hit}[/b] a los ataques de conjuro` : ""}):`)
  .replace(/\(level (\d) version\)/g, "(versión de nivel $1)").replace(/\(included in AC\)/g, "(incluido en la CA)").replace(/\(self only\)/g, "(solo sobre sí)");

// Nombres de los conjuros citados
const spellRefs = (text: string) => text.replace(/\[ref=spell:([^\]|]+)\|[^\]]*\]([^[]*)\[\/ref\]/g, (all, id: string, shown: string) =>
  all.replace(`]${shown}[`, () => `]${(es as Record<string, string>)[`spell:${id}|xphb`] ?? shown}[`));

const ENGLISH = /\b(?:the|and|if|it|its|is|are|of|to|with|has|damage|creature|target|each|makes|takes|takes?|can|feet|level|while|whenever)\b/i;

// Etiquetas de los perfiles en cursiva: «Ataque cuerpo a cuerpo:», «Impacto:», «Fallo:»…
const labels = (text: string) => text.replace(
  /(^|[.:\])] |\n)((?:Ataque (?:cuerpo|a distancia|con arma|de conjuro)[^:[\d]*|Salvación de [A-Z]\S+?|Impacto|(?:Primer |Segundo )?[Ff]allo(?: por \d+ o más| o éxito)?|Éxito|Desencadenante|Respuesta):)/g, "$1[i]$2[/i]");

/** Nombre de un objeto del equipo («chain mail») en español si lo hay. */
export const gearLabel = (item: string) => ((es as Record<string, string>)[`item:${item.toLowerCase()}|xphb`] ?? item).toLowerCase();

function blockText(b: MonsterBlock): string {
  const plain = bbcodeToText(b.text).trim();
  const base = baseName(b.name);
  const trait = TRAITS[base];
  if (trait?.[0].test(plain)) return trait[1];
  return (base === "Multiattack" && multiattack(plain)) || labels(spellRefs(spellcasting(attack(repair(b.text))))).trim();
}

/** Bloques de una criatura para mostrar, sección a sección. Con `spanish` (los escribió su autor) salen tal cual. */
export function monsterBlocks<K extends string>(sections: Record<K, MonsterBlock[]>, { spanish = false }: { spanish?: boolean } = {}): Record<K, MonsterBlockView[]> {
  if (spanish) {
    return Object.fromEntries((Object.entries(sections) as [K, MonsterBlock[]][]).map(([id, blocks]) =>
      [id, blocks.map((b) => ({ name: b.name, original: null, text: labels(b.text), translated: true }))])) as unknown as Record<K, MonsterBlockView[]>;
  }
  const views = (Object.entries(sections) as [K, MonsterBlock[]][]).map(([id, blocks]) => [id, blocks.map((b) => {
    const text = blockText(b);
    return { base: baseName(b.name), name: monsterBlockName(b.name), text, translated: !ENGLISH.test(bbcodeToText(text)) };
  })] as const);
  const english = views.flatMap(([, blocks]) => blocks.filter((b) => !b.translated).map((b) => b.text)).join("\n");
  return Object.fromEntries(views.map(([id, blocks]) => [id, blocks.map(({ base, ...b }) => ({
    ...b, original: NAMES[base] && NAMES[base] !== base && new RegExp(String.raw`\b${base}\b`).test(english) ? base : null,
  }))])) as Record<K, MonsterBlockView[]>;
}
