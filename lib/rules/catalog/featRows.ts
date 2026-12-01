// Filas de la página de Dotes de la sección Sistemas: categoría, requisito (en español) y nivel mínimo de cada dote, con sus
// facetas para el filtro del creador (libro y categoría). Módulo puro.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { isEdition2024, type Facets } from "@/lib/rules/dnd2024/optionFilters";
import { ABILITY_NAMES, toolName } from "@/lib/rules/dnd2024/sheet/labels";
import type { Ability, FeatData } from "@/lib/rules/types";

export type FeatCategory = "general" | "origin" | "other" | "fightingStyle" | "epicBoon" | "species";
export type FeatSort = "name" | "level";

export type FeatRow = {
  key: string;
  name: string;
  /** Nombre original, para buscar también en inglés (vacío si es el mismo). */
  nameEn: string;
  book: string;
  is2024: boolean;
  /** De las Reglas básicas (SRD 5.2.1). */
  basic: boolean;
  category: FeatCategory;
  /** Requisitos en español sin el de nivel, que va en `level`; vacío si no hay. */
  requirement: string;
  /** Nivel de personaje mínimo; `null` si la dote no pide nivel (se ordena como nivel 1). */
  level: number | null;
  description: string;
  translated: boolean;
  facets: Facets;
};

// Códigos de categoría de 5etools; los demás (marcas de dragón `D`, dones oscuros `DG`…) son «Otros rasgos»
const CATEGORY_CODES: Record<string, FeatCategory> = {
  G: "general", O: "origin", FS: "fightingStyle", "FS:P": "fightingStyle", "FS:R": "fightingStyle", EB: "epicBoon",
};

const SPECIES_PREFIX = "Species: ";

/** Categoría de la página: las que piden una especie van aparte; sin código (libros anteriores a 2024), la del catálogo. */
export function featCategory(data: FeatData): FeatCategory {
  if (alternatives(data.prerequisite).some((alt) => alt.some((bit) => bit.startsWith(SPECIES_PREFIX)))) return "species";
  if (data.categoryCode) return CATEGORY_CODES[data.categoryCode] ?? "other";
  return data.category ?? "general";
}

// «Level 4+, STR 13+; or Level 4+, DEX 13+» → [["Level 4+", "STR 13+"], ["Level 4+", "DEX 13+"]]
const alternatives = (text: string | undefined) =>
  text ? text.split("; or ").map((alt) => alt.split(", ").map((b) => b.trim()).filter(Boolean)) : [];
const levelOf = (bit: string) => Number(/^Level (\d+)\+$/.exec(bit)?.[1] ?? 0);

const SPECIES: Record<string, string> = {
  human: "Humano", halfling: "Mediano", elf: "Elfo", "half-elf": "Semielfo", "half-orc": "Semiorco", dwarf: "Enano",
  gnome: "Gnomo", dragonborn: "Dracónido", tiefling: "Tiefling", "small race": "Especie Pequeña",
};
const SUBRACES: Record<string, string> = { drow: "drow", high: "alto", wood: "silvano", deep: "de las profundidades" };
const CLASSES: Record<string, string> = { paladin: "Paladín", ranger: "Explorador", fighter: "Guerrero" };
const ARMOR: Record<string, string> = { light: "armaduras ligeras", medium: "armaduras medias", heavy: "armaduras pesadas", shield: "escudos" };
const ABILITY_CODES = /\b(STR|DEX|CON|INT|WIS|CHA) (\d+)\+/g;

function speciesName(s: string): string {
  const m = /^(.+?) \((.+)\)$/.exec(s);
  const base = m ? m[1] : s;
  const name = SPECIES[base.toLowerCase()] ?? base;
  return m ? `${name} (${SUBRACES[m[2].toLowerCase()] ?? m[2]})` : name;
}

// Una parte del requisito en español; lo que no se reconoce queda como está
function bitEs(bit: string): string {
  const level = levelOf(bit);
  if (level) return `Nivel ${level}+`;
  if (bit.startsWith(SPECIES_PREFIX)) return `Especie: ${bit.slice(SPECIES_PREFIX.length).split(" or ").map(speciesName).join(" o ")}`;
  if (/^(STR|DEX|CON|INT|WIS|CHA) \d+\+/.test(bit)) {
    return bit.replace(ABILITY_CODES, (_, a: string, n: string) => `${ABILITY_NAMES[a.toLowerCase() as Ability]} ${n}+`).replace(/ or /g, " o ");
  }
  if (bit === "Spellcasting") return "Lanzamiento de conjuros";
  if (bit === "Pact Magic") return "Magia de pacto";
  if (bit === "Fighting Style") return "Rasgo Estilo de combate";
  const armor = /^(light|medium|heavy|shield) armor$/.exec(bit);
  if (armor) return `Competencia con ${ARMOR[armor[1]]}`;
  if (/^martial weapon(Group)?$/.test(bit)) return "Competencia con armas marciales";
  const tool = /^(.+) tool$/.exec(bit);
  if (tool) {
    const name = toolName(tool[1]);
    return `Competencia con ${name.charAt(0).toLowerCase()}${name.slice(1)}`;
  }
  const style = /^When Gaining the Level (\d+) (.+) "Fighting Style" Feature$/.exec(bit);
  if (style) return `Al obtener el Estilo de combate de ${CLASSES[style[2].toLowerCase()] ?? style[2]} (nivel ${style[1]})`;
  return bit;
}

/**
 * Requisito y nivel de una dote a partir del texto del importador. Si todas las alternativas piden el mismo nivel, el
 * nivel va aparte y el requisito es lo demás («Nivel 4+, Fuerza 13+; or Nivel 4+, Destreza 13+» → nivel 4 y «Fuerza 13+ o
 * Destreza 13+»); si no, el texto entero y el nivel más bajo (ninguno si alguna alternativa no lo pide).
 */
export function featRequirement(text: string | undefined): { requirement: string; level: number | null } {
  const alts = alternatives(text);
  if (!alts.length) return { requirement: "", level: null };
  const levels = alts.map((alt) => Math.max(0, ...alt.map(levelOf)));
  const same = levels.every((l) => l === levels[0]);
  const shown = same ? alts.map((alt) => alt.filter((b) => !levelOf(b))) : alts;
  // Lo que piden todas las alternativas, una vez y delante: «Nivel 4+, Fuerza 13+ o Destreza 13+»
  const common = shown.length > 1 ? shown[0].filter((b) => shown.every((alt) => alt.includes(b))) : [];
  const rest = shown.map((alt) => alt.filter((b) => !common.includes(b)).map(bitEs).join(", ")).filter(Boolean);
  const requirement = [...common.map(bitEs), ...(rest.length ? [rest.join(" o ")] : [])].join(", ");
  const level = same ? levels[0] : Math.min(...levels);
  return { requirement, level: level > 1 ? level : null };
}

export function featRow(e: CatalogEntry): FeatRow {
  const data = e.data as FeatData;
  const name = e.nameEs || e.name;
  const category = featCategory(data);
  return {
    key: `${e.ref.book}:${e.ref.key}`,
    name,
    nameEn: name === e.name ? "" : e.name,
    book: e.bookName,
    is2024: isEdition2024(e.ref.key),
    basic: e.srd52,
    category,
    ...featRequirement(data.prerequisite),
    description: e.descriptionEs || e.description,
    translated: !!e.descriptionEs || !e.description,
    facets: { book: [e.bookName], category: [category] },
  };
}

const byName = (a: FeatRow, b: FeatRow) =>
  a.name.localeCompare(b.name, "es", { sensitivity: "base" }) || Number(b.is2024) - Number(a.is2024) || a.book.localeCompare(b.book, "es");

/** Por nombre visible (sin distinguir tildes) o por nivel mínimo (las que no piden nivel, como nivel 1) y luego por nombre;
 *  a igual nombre, las de 2024 primero y luego por libro. */
export function sortFeatRows(rows: FeatRow[], by: FeatSort = "name"): FeatRow[] {
  return [...rows].sort((a, b) => (by === "level" ? (a.level ?? 1) - (b.level ?? 1) : 0) || byName(a, b));
}
