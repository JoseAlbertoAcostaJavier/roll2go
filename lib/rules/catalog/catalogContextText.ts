// Texto del catálogo que se le pasa al Asistente de Rol (RAG). Módulo puro.
import { bbcodeToText } from "@/lib/utils/bbcode";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ClassData, EntryKind, SpellData } from "@/lib/rules/types";
import { ABILITY_NAMES, SKILL_NAMES, skillName } from "@/lib/rules/dnd2024/sheet/labels";

// Texto de cada entrada: suficiente para la mayoría de reglas y acota lo que tarda un modelo local en leerlo
export const MAX_ENTRY_CHARS = 1800;

const KIND_LABEL: Partial<Record<EntryKind, string>> = {
  condition: "Estado", action: "Acción", spell: "Conjuro", feat: "Dote", class: "Clase", subclass: "Subclase",
  species: "Especie", lineage: "Linaje", background: "Trasfondo", optionalFeature: "Rasgo opcional", item: "Objeto",
  monster: "Criatura",
};

// Quita < y > para que un texto del catálogo (los libros de usuario también entran) no pueda cerrar las etiquetas
const clean = (s: string) => s.replace(/[<>]/g, "").replace(/\n{3,}/g, "\n\n").trim();

function spellHeader(d: SpellData): string {
  const level = d.level === 0 ? "truco" : `nivel ${d.level}`;
  const flags = [d.concentration && "concentración", d.ritual && "ritual"].filter(Boolean).join(", ");
  return `${level}, ${d.school}. Tiempo: ${d.time}. Alcance: ${d.range}. Componentes: ${d.components}. Duración: ${d.duration}${flags ? ` (${flags})` : ""}.`;
}

// Nombre de un rasgo a partir de su clave («classfeature:sneak attack|rogue|xphb|1» → «Sneak attack»)
const featureKeyName = (key: string) => {
  const base = key.replace(/^[^:]*:/, "").split("|")[0];
  return base ? base[0].toUpperCase() + base.slice(1) : key;
};

/**
 * Datos de una clase en pocas líneas, sacados del catálogo y no de su texto (que se recorta): dado de golpe,
 * salvaciones, cuántas habilidades elige y de qué lista, nivel de la subclase y rasgos por nivel. Sin esto, un modelo
 * pequeño contesta «elige dos habilidades» o se olvida del Ataque furtivo porque no estaba en el trozo de texto.
 * `featureNames`: nombre en español de cada rasgo por su clave (si no, el de la clave).
 */
export function classHeader(d: ClassData, featureNames: Map<string, string> = new Map()): string {
  const lines: string[] = [];
  lines.push(`Dado de golpe: d${d.hitDie}. Salvaciones con competencia: ${d.saves.map((a) => ABILITY_NAMES[a]).join(" y ")}.`);
  // A nivel 1 se toma el máximo del dado (el modelo tendía a contestar «1d10 + 2»)
  lines.push(
    `Puntos de golpe: a nivel 1, ${d.hitDie} + modificador de Constitución (el máximo del dado, sin tirar); en cada nivel ` +
      `siguiente, 1d${d.hitDie} o ${d.hitDie / 2 + 1} + modificador de Constitución.`,
  );
  if (d.skills?.count) {
    const any = !d.skills.from.length || d.skills.from.some((s) => s.toLowerCase() === "any");
    const list = any ? Object.values(SKILL_NAMES) : d.skills.from.map(skillName);
    lines.push(`Habilidades al crearlo: elige ${d.skills.count} de: ${list.join(", ")}.`);
  }
  // Columnas de la tabla de clase a nivel 1 (Ataque furtivo 1d6, Furia 2…): datos que el texto recortado no siempre trae
  const table = (d.table?.columns ?? []).filter((c) => c.values?.[0] && c.values[0] !== "—" && c.values[0] !== "-");
  if (table.length) lines.push(`Tabla de clase a nivel 1: ${table.map((c) => `${c.label} ${c.values[0]}`).join(", ")}.`);
  if (d.subclassLevel) lines.push(`Subclase${d.subclassTitle ? ` (${d.subclassTitle})` : ""}: a nivel ${d.subclassLevel}.`);
  const byLevel = new Map<number, string[]>();
  for (const f of d.features ?? []) {
    const name = featureNames.get(f.ref.key) ?? featureKeyName(f.ref.key);
    byLevel.set(f.level, [...(byLevel.get(f.level) ?? []), name]);
  }
  if (byLevel.size) {
    const levels = [...byLevel].sort((a, b) => a[0] - b[0]).map(([l, names]) => `${l}: ${[...new Set(names)].join(", ")}`);
    lines.push(`Rasgos por nivel: ${levels.join("; ")}.`);
  }
  return lines.join("\n");
}

/** Una entrada como bloque `<entrada>`: tipo, nombre (y el original), libro, datos del conjuro o de la clase y su texto
    recortado. */
export function entryBlock(entry: CatalogEntry, kind: EntryKind, featureNames?: Map<string, string>): string {
  const name = entry.nameEs && entry.nameEs !== entry.name ? `${entry.nameEs} (${entry.name})` : entry.name;
  const body = bbcodeToText(entry.descriptionEs || entry.description || "");
  const text = body.length > MAX_ENTRY_CHARS ? `${body.slice(0, MAX_ENTRY_CHARS).trimEnd()}…` : body;
  const spell = kind === "spell" && entry.data
    ? `${spellHeader(entry.data as SpellData)}\n`
    : kind === "class" && entry.data ? `${classHeader(entry.data as ClassData, featureNames)}\n` : "";
  const attrs = `tipo="${KIND_LABEL[kind] ?? kind}" nombre="${clean(name).replace(/"/g, "'")}" libro="${clean(entry.bookName).replace(/"/g, "'")}"`;
  return `<entrada ${attrs}>\n${clean(spell + text)}\n</entrada>`;
}

/** Bloque `<catalogo>` con las entradas encontradas, o "" si no hay ninguna. */
export function formatCatalogContext(
  found: { entry: CatalogEntry; kind: EntryKind }[],
  fragments: { text: string; kind: FragmentKind }[] = [],
  featureNames?: Map<string, string>,
): string {
  if (!found.length && !fragments.length) return "";
  const blocks = [
    ...found.map((f) => entryBlock(f.entry, f.kind, featureNames)),
    ...fragments.map((f) => fragmentBlock(f.text, f.kind)),
  ];
  return `<catalogo>\n${blocks.join("\n")}\n</catalogo>`;
}

/** Tipo de un fragmento semántico: el de su entrada del catálogo o "guide" (guías propias de knowledge/). */
export type FragmentKind = EntryKind | "guide";

/** Fragmento de la búsqueda semántica: ya lleva su cabecera («Conjuro: … — libro», «Guía: … — Roll2Go») en la primera línea. */
export function fragmentBlock(text: string, kind: FragmentKind): string {
  const label = kind === "guide" ? "Guía" : (KIND_LABEL[kind] ?? kind);
  return `<fragmento tipo="${label}">\n${clean(text)}\n</fragmento>`;
}

/**
 * Fragmentos semánticos que se añaden a las entradas encontradas por nombre: sin los de esas entradas (ya van enteras)
 * ni repetidos, hasta `maxChars` en total para no alargar demasiado el prompt.
 */
export function pickFragments<T extends { ref: { book: string; key: string }; text: string }>(
  hits: T[],
  exclude: { book: string; key: string }[],
  maxChars = 4000,
): T[] {
  const skip = new Set(exclude.map((r) => `${r.book}|${r.key}`));
  const seen = new Set<string>();
  const out: T[] = [];
  let total = 0;
  for (const h of hits) {
    if (skip.has(`${h.ref.book}|${h.ref.key}`) || seen.has(h.text)) continue;
    if (total + h.text.length > maxChars) break;
    seen.add(h.text);
    out.push(h);
    total += h.text.length;
  }
  return out;
}

/** Ventaja de los libros básicos (Manual del Jugador 2024) al ordenar fragmentos parecidos: con puntuaciones casi
 *  iguales, la regla de 2024 va antes que la versión de 2014 o la de otro libro. */
export const CORE_BOOST = 0.04;

/** Ventaja de un rasgo del nivel por el que se pregunta («¿qué obtiene un mago a nivel 2?» → «…, nivel 2: …»): los
 *  embeddings entienden «mago» pero apenas distinguen «nivel 2» de «nivel 8». */
export const LEVEL_BOOST = 0.03;

/** Niveles que nombra una pregunta: «nivel 2», «a nivel 5», «de nivel 11», «niveles 3 y 4». */
export function levelsIn(question: string): Set<number> {
  const out = new Set<number>();
  for (const m of question.matchAll(/\bnivel(?:es)?\s+(\d{1,2})(?:\s*(?:y|o|,)\s*(\d{1,2}))?/gi)) {
    for (const n of [m[1], m[2]]) if (n && Number(n) >= 1 && Number(n) <= 20) out.add(Number(n));
  }
  return out;
}

/** Nivel de la cabecera de un fragmento de rasgo («Rasgo de clase de Mago (Wizard), nivel 2: …»), o null. */
const headerLevel = (text: string) => {
  const m = /^[^\n]*?, nivel (\d{1,2}):/.exec(text);
  return m ? Number(m[1]) : null;
};

/** Los `limit` fragmentos con mejor puntuación, contando la ventaja de los libros básicos y del nivel preguntado. */
export function rankFragments<T extends { ref: { book: string }; score: number; text?: string }>(
  hits: T[],
  core: Set<string>,
  limit = 5,
  question = "",
): T[] {
  const levels = levelsIn(question);
  const value = (h: T) => {
    const level = h.text ? headerLevel(h.text) : null;
    return h.score + (core.has(h.ref.book) ? CORE_BOOST : 0) + (level !== null && levels.has(level) ? LEVEL_BOOST : 0);
  };
  return [...hits].sort((a, b) => value(b) - value(a)).slice(0, limit);
}

/** Clases del personaje del asistente (nombres en español e inglés) con su nivel en cada una. */
export type CharacterProfile = { classes: { names: string[]; level: number }[]; levelUp?: boolean };

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();

/**
 * Si un fragmento de rasgo sirve para el personaje: los rasgos de clase solo de sus clases, y los de clase y subclase
 * solo hasta su nivel (o el siguiente, si está subiendo de nivel), salvo los de un nivel que nombre la pregunta. El
 * resto (conjuros, reglas, guías…) siempre. Sin clase elegida no se filtra nada: está explorando.
 * Evita que, por ejemplo, la Pericia del bardo de nivel 9 («se recomiendan Interpretación y Persuasión») acabe
 * en la respuesta sobre las habilidades de nivel 1.
 */
export function fragmentFitsCharacter(text: string, profile: CharacterProfile, question = ""): boolean {
  if (!profile.classes.length) return true;
  const m = /^Rasgo de (sub)?clase de (.+?)(?: \(([^)]+)\))?, nivel (\d{1,2}):/.exec(text);
  if (!m) return true;
  const [, sub, nameEs, nameEn, lvl] = m;
  const level = Number(lvl);
  if (levelsIn(question).has(level)) return true;
  if (sub) {
    const max = Math.max(...profile.classes.map((c) => c.level)) + (profile.levelUp ? 1 : 0);
    return level <= max;
  }
  const names = [nameEs, nameEn].filter(Boolean).map(fold);
  const own = profile.classes.find((c) => c.names.some((n) => names.includes(fold(n))));
  return !!own && level <= own.level + (profile.levelUp ? 1 : 0);
}
