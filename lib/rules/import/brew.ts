// Convierte un archivo de 5etools (de la comunidad o un libro oficial) en unidades que se pueden elegir por separado: una clase
// con sus rasgos, una especie con sus legados, un conjuro… Lo usan la importación por consola y la web. Módulo puro.
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { EntryKind } from "@/lib/rules/types";
import { BASE_PROPS, baseLookup, propItems, type BaseProp } from "./bases";
import { withHomebrew, type Homebrew } from "./homebrew";
import { MOD_MODES, normalizeAll, type NormalizedEntry, type RawFiles } from "./normalize";

export type BrewSourceInfo = { id: string; name: string; authors: string[]; url: string };
export type BrewEntry = NormalizedEntry & { source: string };
export type ImportUnit = {
  key: string;
  kind: EntryKind;
  name: string;
  source: string;
  /** Clase de una subclase o especie de un legado, para distinguir dos con el mismo nombre. */
  detail: string;
  /** Rasgos, legados… que entran con ella. */
  children: string[];
  /** Clase o especie de la que depende, si es una unidad aparte o no está en el archivo. */
  requires: string | null;
  notes: string[];
};
export type ImportProblem = { name: string; kind: string; reason: string };
export type ConvertedBrew = {
  sources: BrewSourceInfo[];
  edition: BookEdition | null;
  units: ImportUnit[];
  entries: Map<string, BrewEntry>;
  problems: ImportProblem[];
  ignored: { label: string; count: number }[];
  /** Claves que trae el archivo y no se han podido convertir. */
  failed: string[];
};

const KIND_OF_PROP: Partial<Record<BaseProp, EntryKind>> = {
  race: "species", subrace: "lineage", background: "background", feat: "feat", item: "item", itemGroup: "item", baseitem: "item", spell: "spell",
  class: "class", subclass: "subclass", classFeature: "classFeature", subclassFeature: "subclassFeature", optionalfeature: "optionalFeature",
  monster: "monster", action: "action", condition: "condition", disease: "condition", language: "language",
};
export const IMPORTED_PROPS = Object.keys(KIND_OF_PROP) as BaseProp[];
/** Tipo de entrada en el que se convierte cada lista de un archivo. */
export const kindOfProp = (prop: string): EntryKind | undefined => KIND_OF_PROP[prop as BaseProp];

const IGNORED_LABELS: Record<string, string> = {
  adventure: "Aventuras", book: "Capítulos de libro", table: "Tablas", deity: "Deidades", variantrule: "Reglas opcionales", vehicle: "Vehículos",
  magicvariant: "Variantes de objetos mágicos", trap: "Trampas y peligros", hazard: "Trampas y peligros", object: "Objetos del escenario",
  reward: "Dones y recompensas", boon: "Dones y recompensas", cult: "Cultos", psionic: "Psiónica", charoption: "Opciones de personaje",
  deck: "Barajas", recipe: "Recetas", legendaryGroup: "Guaridas y efectos regionales",
};
// Datos de apoyo de otros elementos o de FoundryVTT: no son contenido que echar en falta
const SUPPORT = /Fluff$|^foundry|^roll20|^(adventureData|bookData|spellList|itemProperty|itemType|itemTypeAdditionalEntries|itemEntry|itemMastery|skill|sense|card|citation|name|status|makebrewCreatureTrait)$/;

const LIMITS = { key: 200, name: 120, text: 50_000, data: 300_000 };
const UNAPPLIED = "Copia con cambios que Roll2Go no aplica: revisa su texto.";
const LOOSE_FEATURE = "Añade un rasgo a una clase que ya existe, y eso no se puede importar.";

type Rec = Record<string, unknown>;
const isObj = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown) => (typeof v === "string" ? v : "");
const lower = (s: string) => s.toLowerCase();

function tooLong(e: NormalizedEntry): string | null {
  if (e.name.length > LIMITS.name || e.key.length > LIMITS.key || e.identifier.length > LIMITS.name) return "Su nombre es demasiado largo.";
  if (e.description.length > LIMITS.text || (e.lore?.length ?? 0) > LIMITS.text) return "Su texto es demasiado largo.";
  return JSON.stringify(e.data).length > LIMITS.data ? "Tiene demasiados datos." : null;
}

/** El motivo de un error del conversor, para quien importa. */
function reasonOf(errors: string[]): string {
  const base = /^no se encuentra la base de _copy: (.*)\|(.*)$/.exec(errors[0] ?? "");
  if (base) return `Es una copia de ${base[1]} (${base[2]}), que no está en Roll2Go.`;
  return "Le faltan datos, o están en un formato que Roll2Go no entiende.";
}

// ¿Pide la copia algún cambio que el conversor no hace?
function hasUnapplied(raw: Rec): boolean {
  const copy = raw._copy;
  if (!isObj(copy)) return false;
  if (copy._templates !== undefined) return true;
  return Object.entries(isObj(copy._mod) ? copy._mod : {}).some(([prop, ops]) =>
    prop === "*" || prop === "_" || (Array.isArray(ops) ? ops : [ops]).some((op) => !isObj(op) || !MOD_MODES.has(str(op.mode))));
}

/** Fuentes con algún elemento, primero las declaradas en `_meta`. */
function sourcesOf(brew: Homebrew): BrewSourceInfo[] {
  const used = new Map<string, string>();
  for (const prop of IMPORTED_PROPS) for (const raw of propItems(brew, prop)) if (str(raw.source)) used.set(lower(str(raw.source)), str(raw.source));
  const declared = (Array.isArray(brew._meta?.sources) ? brew._meta.sources : []).filter((s) => isObj(s) && str(s.json));
  const out: BrewSourceInfo[] = [];
  for (const s of declared) {
    if (!used.delete(lower(s.json))) continue;
    out.push({ id: s.json, name: str(s.full) || s.json, authors: (Array.isArray(s.authors) ? s.authors : []).filter((a) => typeof a === "string"), url: str(s.url) });
  }
  return [...out, ...[...used.values()].map((id) => ({ id, name: id, authors: [], url: "" }))];
}

/** `bases`: los originales oficiales que copian sus elementos (`neededBases`); nunca salen como unidades. */
export function convertBrew(brew: Homebrew, bases: RawFiles): ConvertedBrew {
  const sources = sourcesOf(brew);
  const files = withHomebrew(bases, brew);
  const skip = new Set<unknown>(allRaw(bases));
  const entries = new Map<string, BrewEntry>();
  const problems: ImportProblem[] = [];
  const failed = new Set<string>();
  for (const { id } of sources) {
    const out = normalizeAll(files, id, { skip, foreignSubraces: true });
    for (const e of out.errors) {
      failed.add(e.key);
      problems.push({ name: e.name || e.key.replace(/^\w+:/, "").split("|")[0], kind: e.key.split(":")[0], reason: reasonOf(e.errors) });
    }
    for (const e of out.entries) {
      const reason = tooLong(e);
      if (reason) {
        failed.add(e.key);
        problems.push({ name: e.name.slice(0, LIMITS.name), kind: e.kind, reason });
      } else if (!entries.has(e.key)) {
        // Lo reimpreso en otro libro también se ofrece: lo ha elegido quien importa
        const entry: BrewEntry = { ...e, source: id };
        delete entry.superseded;
        entries.set(e.key, entry);
      }
    }
  }

  // Los rasgos y legados entran con su clase, subclase o especie, si está en el archivo
  const children = new Map<string, string[]>();
  for (const e of [...entries.values()]) {
    const parent = e.parent?.key;
    if (!parent || e.kind === "subclass") continue;
    if (entries.has(parent)) children.set(parent, [...(children.get(parent) ?? []), e.key]);
    else if (e.kind === "classFeature" || e.kind === "subclassFeature") {
      entries.delete(e.key);
      if (failed.has(parent)) failed.add(e.key);
      if (!failed.has(parent)) problems.push({ name: e.name, kind: e.kind, reason: LOOSE_FEATURE });
    }
  }

  const changed = new Set<string>();
  const parentName = new Map<string, string>();
  for (const prop of IMPORTED_PROPS) {
    for (const raw of propItems(brew, prop)) {
      const id = `${KIND_OF_PROP[prop]}:${baseLookup(raw)}`;
      if (hasUnapplied(raw)) changed.add(id);
    }
  }
  const noteId = (e: BrewEntry) => `${e.kind}:${lower(`${e.name}|${e.source}`)}`;
  for (const s of propItems(brew, "subclass")) parentName.set(lower(`${str(s.className)}|${str(s.classSource)}`), str(s.className));
  for (const s of propItems(brew, "subrace")) parentName.set(lower(`${str(s.raceName)}|${str(s.raceSource)}`), str(s.raceName));

  const inside = new Set([...children.values()].flat());
  const units = [...entries.values()].filter((e) => !inside.has(e.key)).map((e): ImportUnit => {
    const kids = children.get(e.key) ?? [];
    const parent = e.parent?.key ?? null;
    return {
      key: e.key, kind: e.kind, name: e.name, source: e.source, children: kids, requires: parent,
      detail: parent ? (entries.get(parent)?.name ?? parentName.get(parent.replace(/^\w+:/, "")) ?? "") : "",
      notes: [e, ...kids.map((k) => entries.get(k)!)].some((x) => changed.has(noteId(x))) ? [UNAPPLIED] : [],
    };
  });

  const counts = new Map<string, number>();
  for (const [prop, list] of Object.entries(brew as Rec)) {
    if (!Array.isArray(list) || !list.length || prop.startsWith("_") || (BASE_PROPS as readonly string[]).includes(prop) || SUPPORT.test(prop)) continue;
    const label = IGNORED_LABELS[prop] ?? "Otros";
    counts.set(label, (counts.get(label) ?? 0) + list.length);
  }
  const edition = brew._meta?.edition === "one" ? "2024" : brew._meta?.edition === "classic" ? "2014" : null;
  return { sources, edition, units, entries, problems, ignored: [...counts].map(([label, count]) => ({ label, count })), failed: [...failed] };
}

// Todos los elementos sueltos de unos archivos
const allRaw = (files: RawFiles): unknown[] =>
  Object.values(files).flatMap((f): unknown[] => (Array.isArray(f) ? f : [f])).flatMap((f) => (isObj(f) ? Object.values(f) : [])).flatMap((l) => (Array.isArray(l) ? l : []));
