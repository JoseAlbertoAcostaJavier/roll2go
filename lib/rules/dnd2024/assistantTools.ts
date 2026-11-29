// Herramientas deterministas del Asistente de Rol (fase 5). Sin «tool calling»: el servidor reconoce en la pregunta los
// cálculos más habituales, los hace con estas funciones y le pasa al modelo el resultado con su desglose, que el modelo
// explica sin recalcular. Las tiradas de dados las hace el servidor con un generador aleatorio, nunca el modelo.
// Módulo puro (el generador de números se inyecta).
import { parseDice } from "@/lib/shared/dice";
import type { Ability } from "@/lib/rules/types";

export type ToolResult = {
  tool: "modifier" | "proficiency" | "attack" | "spellcasting" | "encounter" | "dice" | "hitPoints";
  /** Resultado y desglose en una línea legible para el modelo. */
  text: string;
  /** Entrada no válida: `text` explica por qué (AC-16). */
  error?: boolean;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const sign = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

// ---------- fórmulas (D&D 5e: iguales en 2014 y 2024) ----------

/** Modificador de una puntuación de característica (1 a 30). */
export const abilityModifier = (score: number) => Math.floor((score - 10) / 2);
/** Bonificador de competencia por nivel de personaje (1 a 20). */
export const proficiencyBonus = (level: number) => 2 + Math.floor((level - 1) / 4);

const validScore = (n: number) => Number.isInteger(n) && n >= 1 && n <= 30;
const validLevel = (n: number) => Number.isInteger(n) && n >= 1 && n <= 20;

// ---------- encuentros (Manual del Dungeon Master 2024) ----------

/** PX por personaje según su nivel y la dificultad (baja, moderada, alta). Tabla «Presupuesto de PX por personaje». */
export const XP_BUDGET_2024: Record<number, [number, number, number]> = {
  1: [50, 75, 100], 2: [100, 150, 200], 3: [150, 225, 400], 4: [250, 375, 500], 5: [500, 750, 1100],
  6: [600, 1000, 1400], 7: [750, 1300, 1700], 8: [1000, 1700, 2100], 9: [1300, 2000, 2600], 10: [1600, 2300, 3100],
  11: [1900, 2900, 4100], 12: [2200, 3700, 4700], 13: [2600, 4200, 5400], 14: [2900, 4900, 6200], 15: [3300, 5400, 7800],
  16: [3800, 6100, 9800], 17: [4500, 7200, 11700], 18: [5000, 8700, 14200], 19: [5500, 10700, 17200], 20: [6400, 13200, 22000],
};

/** PX de una criatura según su valor de desafío. */
export const XP_BY_CR: Record<string, number> = {
  "0": 10, "1/8": 25, "1/4": 50, "1/2": 100, "1": 200, "2": 450, "3": 700, "4": 1100, "5": 1800, "6": 2300, "7": 2900,
  "8": 3900, "9": 5000, "10": 5900, "11": 7200, "12": 8400, "13": 10000, "14": 11500, "15": 13000, "16": 15000,
  "17": 18000, "18": 20000, "19": 22000, "20": 25000, "21": 33000, "22": 41000, "23": 50000, "24": 62000, "25": 75000,
  "26": 90000, "27": 105000, "28": 120000, "29": 135000, "30": 155000,
};

export type EncounterInput = { party: { count: number; level: number }[]; monsters: { count: number; cr: string }[] };

/** Presupuesto del grupo y dificultad estimada de un encuentro (2024: sin multiplicadores por número de criaturas). */
export function encounterDifficulty(input: EncounterInput): ToolResult {
  const bad = input.party.find((p) => !validLevel(p.level) || p.count < 1 || p.count > 12);
  if (!input.party.length || bad) {
    return { tool: "encounter", error: true, text: "Encuentro no calculado: indica cuántos personajes hay (1 a 12) y su nivel (1 a 20)." };
  }
  const unknown = input.monsters.find((m) => XP_BY_CR[m.cr] === undefined || m.count < 1 || m.count > 50);
  if (unknown) return { tool: "encounter", error: true, text: `Encuentro no calculado: el VD «${unknown.cr}» no es válido (0, 1/8, 1/4, 1/2 o 1 a 30).` };

  const budget = [0, 1, 2].map((i) => input.party.reduce((n, p) => n + p.count * XP_BUDGET_2024[p.level][i], 0)) as [number, number, number];
  const partyText = input.party.map((p) => `${p.count} de nivel ${p.level}`).join(" y ");
  const budgetText = `presupuesto del grupo (${partyText}): baja ${budget[0]} PX, moderada ${budget[1]} PX, alta ${budget[2]} PX`;
  if (!input.monsters.length) return { tool: "encounter", text: `Encuentro (reglas de 2024): ${budgetText}.` };

  const xp = input.monsters.reduce((n, m) => n + m.count * XP_BY_CR[m.cr], 0);
  const monstersText = input.monsters.map((m) => `${m.count} × VD ${m.cr} (${XP_BY_CR[m.cr]} PX)`).join(" + ");
  const level = xp <= budget[0] ? "baja o menos" : xp <= budget[1] ? "moderada" : xp <= budget[2] ? "alta" : "por encima de alta (muy peligroso)";
  return {
    tool: "encounter",
    text: `Encuentro (reglas de 2024): ${monstersText} = ${xp} PX; ${budgetText}. Dificultad estimada: ${level}. Es una estimación: el terreno, las tácticas y los recursos del grupo la cambian.`,
  };
}

// ---------- tiradas ----------

/** Tirada de dados con el generador dado (en el servidor, uno criptográfico). */
export function rollDice(expr: string, randomInt: (min: number, max: number) => number): ToolResult {
  // «d20» es «1d20»
  const d = parseDice(expr.replace(/\s+/g, "").replace(/^d/i, "1d"));
  if (!d) return { tool: "dice", error: true, text: `Tirada no hecha: «${expr}» no es una expresión de dados válida (por ejemplo, 2d6+3).` };
  const rolls = Array.from({ length: d.count }, () => randomInt(1, d.sides + 1));
  const total = rolls.reduce((a, b) => a + b, 0) + d.modifier;
  return { tool: "dice", text: `Tirada de ${d.text}: dados [${rolls.join(", ")}]${d.modifier ? ` ${sign(d.modifier)}` : ""} = ${total}.` };
}

// ---------- reconocer los cálculos en la pregunta ----------

const ABILITY_WORDS: [RegExp, Ability][] = [
  // «con» no se admite como abreviatura de Constitución: es la preposición («ataque con 16 de Fuerza»)
  [/\b(fuerza|fue)\b/, "str"], [/\b(destreza|des)\b/, "dex"], [/\b(constitucion)\b/, "con"],
  [/\b(inteligencia|int)\b/, "int"], [/\b(sabiduria|sab)\b/, "wis"], [/\b(carisma|car)\b/, "cha"],
];
const ABILITY_ES: Record<Ability, string> = { str: "Fuerza", dex: "Destreza", con: "Constitución", int: "Inteligencia", wis: "Sabiduría", cha: "Carisma" };

/** «Fuerza 16», «FUE de 16», «16 de Fuerza». */
function abilityScoreIn(q: string): { ability: Ability; score: number } | null {
  for (const [re, ability] of ABILITY_WORDS) {
    const src = re.source.replace(/^\\b\(|\)\\b$/g, "");
    const m = new RegExp(`\\b(?:${src})\\s*(?:de\\s+)?(\\d{1,2})\\b|\\b(\\d{1,2})\\s+(?:de|en)\\s+(?:${src})\\b`).exec(q);
    if (m) return { ability, score: Number(m[1] ?? m[2]) };
  }
  return null;
}
const levelIn = (q: string) => {
  const m = /\bnivel\s+(\d{1,2})\b|\b(\d{1,2})\s*(?:º|o)?\s*nivel\b/.exec(q);
  return m ? Number(m[1] ?? m[2]) : null;
};
const proficiencyIn = (q: string) => {
  const m = /\bcompetencia\s*(?:de\s*)?\+?\s*(\d)\b/.exec(q);
  return m ? Number(m[1]) : null;
};

/** Grupo: «4 personajes de nivel 3», «tres jugadores de nivel 5». */
const NUMBER_WORDS: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10 };
const num = (s: string) => NUMBER_WORDS[s] ?? Number(s);
const NUM = "(\\d{1,2}|un|una|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)";

function encounterIn(q: string): EncounterInput | null {
  const party = [...q.matchAll(new RegExp(`\\b${NUM}\\s+(?:personajes|jugadores|pjs|aventureros|heroes)\\s+de\\s+nivel\\s+(\\d{1,2})\\b`, "g"))]
    .map((m) => ({ count: num(m[1]), level: Number(m[2]) }));
  if (!party.length) return null;
  const monsters = [...q.matchAll(new RegExp(`\\b${NUM}\\s+[^\\d,.;:]{0,40}?\\b(?:vd|valor de desafio)\\s*(1/8|1/4|1/2|\\d{1,2})\\b`, "g"))]
    .map((m) => ({ count: num(m[1]), cr: m[2] }));
  return { party, monsters };
}

const DICE_REQUEST = /\b(?:tira(?:me)?|lanza(?:me)?|tirar|lanzar|haz(?:me)? una tirada de)\s+(?:un(?:a)?\s+|los\s+)?(\d{0,2}\s*d\s*\d{1,3}(?:\s*[+-]\s*\d{1,3})?)/;

/**
 * Cálculos que pide la pregunta, ya hechos. `systemId`: solo D&D 5e tiene herramientas (los encuentros, solo con las
 * reglas de 2024); en otro sistema, si se pide un cálculo, se dice que no hay herramienta en vez de inventarlo.
 */
export function toolsFor(question: string, systemId: string, randomInt: (min: number, max: number) => number): ToolResult[] {
  const q = fold(question);
  const out: ToolResult[] = [];

  const dice = DICE_REQUEST.exec(q);
  if (dice) out.push(rollDice(dice[1], randomInt));

  const dnd = systemId === "dnd-2024" || systemId === "dnd-5";
  // «modificador de 16», y también «¿cuánto suma una característica de 22?»
  const wantsMod = /\bmodificador/.test(q) || /\b(cuanto|que) (suma|da|aporta) (una|la) (caracteristica|puntuacion)\b/.test(q);
  const wantsProf = /\bcompetencia\b/.test(q) && levelIn(q) !== null && !/\bataque\b|\bcd\b/.test(q);
  const wantsAttack = /\b(ataque|atacar|impactar)\b/.test(q) && !!abilityScoreIn(q);
  // La CD también cuando se pregunta qué hay que superar para resistir los conjuros
  const wantsSpell = (/\b(cd|dificultad)\b.*\bconjuro|\bconjuro.*\b(cd|dificultad)\b|\bataque de conjuro/.test(q)
    || /\b(superar|sacar|resistir|salvarse|salvacion)\b.*\bconjuros?\b/.test(q)) && !!abilityScoreIn(q);
  const encounter = encounterIn(q);
  if (!dnd) {
    if (wantsMod || wantsProf || wantsAttack || wantsSpell || encounter) {
      out.push({ tool: "modifier", error: true, text: "Roll2Go no tiene herramientas de cálculo para este sistema: no des un resultado numérico como si estuviera calculado." });
    }
    return out;
  }

  const score = abilityScoreIn(q);
  const level = levelIn(q);
  const profGiven = proficiencyIn(q);
  // Competencia: la dicha («competencia +2») o la del nivel; si el nivel no es válido, error
  const prof = (): { value: number; why: string } | ToolResult => {
    if (profGiven !== null) return { value: profGiven, why: `competencia ${sign(profGiven)}` };
    if (level === null) return { value: 2, why: "competencia +2 (nivel 1 a 4: no se ha dicho el nivel)" };
    if (!validLevel(level)) return { tool: "proficiency", error: true, text: `Cálculo no hecho: el nivel ${level} no es válido (1 a 20).` };
    return { value: proficiencyBonus(level), why: `competencia ${sign(proficiencyBonus(level))} por nivel ${level}` };
  };

  if (score && !validScore(score.score)) {
    out.push({ tool: "modifier", error: true, text: `Cálculo no hecho: una puntuación de característica va de 1 a 30 (se ha dicho ${score.score}).` });
  } else if (wantsSpell && score) {
    const p = prof();
    if ("tool" in p) out.push(p);
    else {
      const mod = abilityModifier(score.score);
      out.push({
        tool: "spellcasting",
        text: `Lanzamiento con ${ABILITY_ES[score.ability]} ${score.score} (modificador ${sign(mod)}) y ${p.why}: CD de salvación de conjuros = 8 ${sign(mod)} ${sign(p.value)} = ${8 + mod + p.value}; bonificador de ataque de conjuro = ${sign(mod)} ${sign(p.value)} = ${sign(mod + p.value)}.`,
      });
    }
  } else if (wantsAttack && score) {
    const p = prof();
    if ("tool" in p) out.push(p);
    else {
      const mod = abilityModifier(score.score);
      out.push({
        tool: "attack",
        text: `Ataque con ${ABILITY_ES[score.ability]} ${score.score} (modificador ${sign(mod)}) y ${p.why}: bonificador de ataque = ${sign(mod)} ${sign(p.value)} = ${sign(mod + p.value)}; el daño suma ${sign(mod)} al dado del arma. Supone que el arma usa esa característica, que hay competencia con ella y que no hay otros modificadores (estilo de combate, objetos mágicos…).`,
      });
    }
  } else if (wantsMod) {
    const n = score?.score ?? Number(/\b(\d{1,2})\b/.exec(q)?.[1] ?? NaN);
    if (!Number.isNaN(n)) {
      out.push(validScore(n)
        ? { tool: "modifier", text: `Modificador de una puntuación de ${n}: (${n} − 10) / 2, redondeando hacia abajo = ${sign(abilityModifier(n))}.` }
        : { tool: "modifier", error: true, text: `Cálculo no hecho: una puntuación de característica va de 1 a 30 (se ha dicho ${n}).` });
    }
  }

  if (wantsProf && level !== null) {
    out.push(validLevel(level)
      ? { tool: "proficiency", text: `Bonificador de competencia a nivel ${level}: 2 + (${level} − 1) / 4, redondeando hacia abajo = ${sign(proficiencyBonus(level))}.` }
      : { tool: "proficiency", error: true, text: `Cálculo no hecho: el nivel ${level} no es válido (1 a 20).` });
  }

  // Puntos de golpe de una clase a un nivel con su Constitución (2024: el modelo contestaba «1d10 + 2» a nivel 1)
  const hp = hitPointsIn(q);
  if (hp) out.push(hp);

  if (encounter) {
    out.push(systemId === "dnd-2024"
      ? encounterDifficulty(encounter)
      : { tool: "encounter", error: true, text: "Roll2Go solo calcula la dificultad de encuentros con las reglas de 2024 (las de 2014 usan multiplicadores): no la des como calculada." });
  }
  return out;
}

/** Dado de golpe de cada clase de 2024 (nombre en español sin tildes y en inglés). */
const HIT_DIE_2024: Record<string, number> = {
  barbaro: 12, barbarian: 12, guerrero: 10, fighter: 10, paladin: 10, explorador: 10, ranger: 10,
  bardo: 8, bard: 8, clerigo: 8, cleric: 8, druida: 8, druid: 8, monje: 8, monk: 8, picaro: 8, rogue: 8, brujo: 8, warlock: 8,
  hechicero: 6, sorcerer: 6, mago: 6, wizard: 6,
};

/**
 * «¿Cuántos puntos de golpe tiene un guerrero de nivel 5 con Constitución 14?»: a nivel 1, el máximo del dado más el
 * modificador de Constitución; después, la media del dado (la mitad + 1) más el modificador por cada nivel. Sin
 * Constitución en la pregunta no se calcula (no se supone).
 */
export function hitPointsIn(q: string): ToolResult | null {
  if (!/\b(puntos de golpe|pg)\b/.test(q)) return null;
  const cls = Object.keys(HIT_DIE_2024).find((c) => new RegExp(`\\b${c}s?\\b`).test(q));
  const score = abilityScoreIn(q);
  const level = levelIn(q);
  if (!cls || level === null || !score || score.ability !== "con") return null;
  if (!validLevel(level) || !validScore(score.score)) {
    return { tool: "hitPoints", error: true, text: "Cálculo no hecho: el nivel va de 1 a 20 y la Constitución de 1 a 30." };
  }
  const die = HIT_DIE_2024[cls];
  const mod = abilityModifier(score.score);
  const first = Math.max(1, die + mod);
  const avg = die / 2 + 1;
  const total = first + (level - 1) * Math.max(1, avg + mod);
  const base = `Puntos de golpe de ${cls} (dado de golpe d${die}) con Constitución ${score.score} (modificador ${sign(mod)})`;
  return {
    tool: "hitPoints",
    text: level === 1
      ? `${base} a nivel 1: ${die} (máximo del dado, sin tirar) ${sign(mod)} = ${first}.`
      : `${base} a nivel ${level}, con la media del dado: nivel 1 = ${die} ${sign(mod)} = ${first}; cada nivel siguiente ${avg} ${sign(mod)} = ${avg + mod}; total ${first} + ${level - 1} × ${avg + mod} = ${total}. Si se tiran los dados en vez de usar la media, el total cambia.`,
  };
}

/** Bloque para el prompt. */
export const toolsContext = (results: ToolResult[]) =>
  results.map((r) => `<calculo tipo="${r.tool}"${r.error ? ' valido="no"' : ""}>${r.text.replace(/[<>]/g, "")}</calculo>`).join("\n");

// ---------- «tool calling» (fase 6, opcional: AI_TOOL_CALLING=on) ----------

/** Herramientas que se ofrecen al modelo, en el formato de las API compatibles con OpenAI. */
export const TOOL_DEFINITIONS = [
  {
    type: "function",
    function: {
      name: "ability_modifier",
      description: "Modificador de una puntuación de característica de D&D 5e.",
      parameters: { type: "object", properties: { score: { type: "integer", description: "Puntuación (1 a 30)" } }, required: ["score"] },
    },
  },
  {
    type: "function",
    function: {
      name: "proficiency_bonus",
      description: "Bonificador de competencia de D&D 5e según el nivel de personaje.",
      parameters: { type: "object", properties: { level: { type: "integer", description: "Nivel de personaje (1 a 20)" } }, required: ["level"] },
    },
  },
  {
    type: "function",
    function: {
      name: "attack_bonus",
      description: "Bonificador de ataque con un arma: modificador de la característica más competencia.",
      parameters: {
        type: "object",
        properties: {
          score: { type: "integer", description: "Puntuación de la característica del ataque (1 a 30)" },
          level: { type: "integer", description: "Nivel de personaje (1 a 20), si no se da la competencia" },
          proficiency: { type: "integer", description: "Bonificador de competencia, si se conoce (2 a 6)" },
        },
        required: ["score"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "spell_save_dc",
      description: "CD de salvación y bonificador de ataque de los conjuros: 8 + modificador + competencia.",
      parameters: {
        type: "object",
        properties: {
          score: { type: "integer", description: "Puntuación de la característica de lanzamiento (1 a 30)" },
          level: { type: "integer", description: "Nivel de personaje (1 a 20), si no se da la competencia" },
          proficiency: { type: "integer", description: "Bonificador de competencia, si se conoce (2 a 6)" },
        },
        required: ["score"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "encounter_difficulty",
      description: "Presupuesto de PX y dificultad estimada de un encuentro con las reglas de D&D 2024.",
      parameters: {
        type: "object",
        properties: {
          party: { type: "array", items: { type: "object", properties: { count: { type: "integer" }, level: { type: "integer" } }, required: ["count", "level"] } },
          monsters: { type: "array", items: { type: "object", properties: { count: { type: "integer" }, cr: { type: "string", description: "VD: 0, 1/8, 1/4, 1/2 o 1 a 30" } }, required: ["count", "cr"] } },
        },
        required: ["party"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "roll_dice",
      description: "Tira dados de verdad (por ejemplo 1d20+5 o 3d6). Úsalo siempre que el usuario pida una tirada.",
      parameters: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"] },
    },
  },
] as const;

const int = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? v : typeof v === "string" && /^\d{1,3}$/.test(v) ? Number(v) : null);

/**
 * Ejecuta una llamada del modelo validando sus argumentos (nunca se fía de ellos): devuelve el resultado o un error
 * controlado. `systemId`: fuera de D&D 5e solo se puede tirar dados; los encuentros, solo con las reglas de 2024.
 */
export function runToolCall(name: string, rawArgs: string, systemId: string, randomInt: (min: number, max: number) => number): ToolResult {
  let args: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawArgs || "{}");
    args = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return { tool: "modifier", error: true, text: "Argumentos no válidos." };
  }
  if (name === "roll_dice") return rollDice(String(args.expression ?? "").slice(0, 20), randomInt);
  const dnd = systemId === "dnd-2024" || systemId === "dnd-5";
  if (!dnd) return { tool: "modifier", error: true, text: "Roll2Go no tiene herramientas de cálculo para este sistema." };

  const score = int(args.score);
  const level = int(args.level);
  const given = int(args.proficiency);
  const prof = (): number | ToolResult => {
    if (given !== null) return given >= 2 && given <= 6 ? given : { tool: "proficiency", error: true, text: `Competencia ${given} no válida (2 a 6).` };
    if (level === null) return 2;
    return validLevel(level) ? proficiencyBonus(level) : { tool: "proficiency", error: true, text: `Nivel ${level} no válido (1 a 20).` };
  };
  switch (name) {
    case "ability_modifier":
      return score !== null && validScore(score)
        ? { tool: "modifier", text: `Modificador de ${score}: ${sign(abilityModifier(score))}.` }
        : { tool: "modifier", error: true, text: "Puntuación no válida (1 a 30)." };
    case "proficiency_bonus":
      return level !== null && validLevel(level)
        ? { tool: "proficiency", text: `Competencia a nivel ${level}: ${sign(proficiencyBonus(level))}.` }
        : { tool: "proficiency", error: true, text: "Nivel no válido (1 a 20)." };
    case "attack_bonus":
    case "spell_save_dc": {
      if (score === null || !validScore(score)) return { tool: "attack", error: true, text: "Puntuación no válida (1 a 30)." };
      const p = prof();
      if (typeof p !== "number") return p;
      const mod = abilityModifier(score);
      return name === "attack_bonus"
        ? { tool: "attack", text: `Ataque: ${sign(mod)} (característica ${score}) ${sign(p)} (competencia) = ${sign(mod + p)}.` }
        : { tool: "spellcasting", text: `CD de conjuros: 8 ${sign(mod)} ${sign(p)} = ${8 + mod + p}; ataque de conjuro ${sign(mod + p)}.` };
    }
    case "encounter_difficulty": {
      if (systemId !== "dnd-2024") return { tool: "encounter", error: true, text: "Solo se calcula con las reglas de 2024." };
      const list = (v: unknown) => (Array.isArray(v) ? v.slice(0, 10) : []);
      return encounterDifficulty({
        party: list(args.party).map((p: { count?: unknown; level?: unknown }) => ({ count: int(p?.count) ?? 0, level: int(p?.level) ?? 0 })),
        monsters: list(args.monsters).map((m: { count?: unknown; cr?: unknown }) => ({ count: int(m?.count) ?? 0, cr: String(m?.cr ?? "") })),
      });
    }
    default:
      return { tool: "modifier", error: true, text: `Herramienta desconocida: ${name.slice(0, 40)}.` };
  }
}
