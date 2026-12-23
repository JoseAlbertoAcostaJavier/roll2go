// Límites de un archivo que sube un usuario, comprobados antes de convertirlo. Módulo puro.
import { BASE_PROPS, baseLookup, ITEM_PROPS, propItems, type BaseProp } from "./bases";
import type { Homebrew } from "./homebrew";
import type { RawFiles } from "./normalize";

export const IMPORT_LIMITS = {
  bytes: 8 * 1024 * 1024,
  elements: 6000,
  depth: 80,
  /** Caracteres de un solo texto (el más largo de los libros oficiales no llega a 6000). */
  text: 20_000,
  /** Etiquetas `{@…}` una dentro de otra (en los libros oficiales, dos). */
  tags: 20,
  /** Caracteres que se pueden generar al resolver copias y versiones (el libro oficial que más, un millón y medio). */
  copied: 16_000_000,
};

const TOO_COMPLEX = "El archivo es demasiado complejo.";
type Rec = Record<string, unknown>;
const isObj = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

function tagDepth(s: string): number {
  let [depth, most] = [0, 0];
  for (const [brace] of s.matchAll(/[{}]/g)) most = Math.max(most, (depth = brace === "{" ? depth + 1 : Math.max(0, depth - 1)));
  return most;
}

/** Mensaje si el archivo no se puede tratar; `null` si vale. Recorre sin recursión, para no desbordar la pila. */
export function checkBrewShape(value: unknown): string | null {
  if (!isObj(value)) return "Este archivo no es de 5etools.";
  let elements = 0;
  for (const v of Object.values(value)) if (Array.isArray(v)) elements += v.length;
  if (elements > IMPORT_LIMITS.elements) return `El archivo tiene más de ${IMPORT_LIMITS.elements} elementos.`;
  const stack: { v: unknown; depth: number }[] = [{ v: value, depth: 0 }];
  for (let top = stack.pop(); top; top = stack.pop()) {
    const { v, depth } = top;
    if (typeof v === "string") {
      // Una tira larga de espacios no sale en ningún libro y hace muy lentas las búsquedas en el texto
      if (v.length > IMPORT_LIMITS.text || /\s{100}/.test(v)) return "El archivo tiene un texto demasiado largo.";
      if (tagDepth(v) > IMPORT_LIMITS.tags) return TOO_COMPLEX;
    } else if (v && typeof v === "object") {
      if (depth > IMPORT_LIMITS.depth) return "El archivo tiene datos demasiado anidados.";
      for (const x of Object.values(v)) stack.push({ v: x, depth: depth + 1 });
    }
  }
  return null;
}

// Cuánto ocupa una versión: su base, lo suyo y, si es una plantilla con variables, lo que crecen al sustituirse
function versionsSize(raw: Rec, base: number): number {
  let total = 0;
  for (const v of Array.isArray(raw._versions) ? raw._versions.filter(isObj) : []) {
    const impls = isObj(v._abstract) && Array.isArray(v._implementations) ? v._implementations.filter(isObj) : null;
    if (!impls) { total += base + JSON.stringify(v).length; continue; }
    const template = JSON.stringify(v._abstract);
    for (const impl of impls) {
      const own = JSON.stringify(impl);
      const holes = (template.match(/\{\{/g)?.length ?? 0) + (own.match(/\{\{/g)?.length ?? 0);
      const longest = Math.max(0, ...(isObj(impl._variables) ? Object.values(impl._variables) : []).map((x) => String(x).length));
      total += base + template.length + own.length + holes * longest;
    }
  }
  return total;
}

/** Mensaje si resolver las copias y versiones generaría demasiado texto; `null` si vale. Se calcula sin copiar nada. */
export function checkCopyBudget(brew: Homebrew, bases: RawFiles): string | null {
  const official: Record<string, unknown[] | undefined> = {
    race: bases.races?.race, subrace: bases.races?.subrace, background: bases.backgrounds?.background, feat: bases.feats?.feat,
    item: bases.items?.item, itemGroup: bases.items?.itemGroup, baseitem: bases.itemsBase?.baseitem, language: bases.languages?.language,
    optionalfeature: bases.optionalFeatures?.optionalfeature, action: bases.actions?.action, condition: bases.conditions?.condition,
    disease: bases.conditions?.disease, backgroundFluff: bases.backgroundFluff?.backgroundFluff,
    monster: bases.bestiary?.flatMap((f) => f.monster ?? []), spell: bases.spells?.flatMap((f) => f.spell ?? []),
  };
  for (const kind of ["class", "subclass", "classFeature", "subclassFeature"] as const) official[kind] = bases.classes?.flatMap((f) => f[kind] ?? []);
  const poolName = (prop: BaseProp) => (ITEM_PROPS.includes(prop) ? "item" : prop);
  const pools = new Map<string, Map<string, Rec>>();
  for (const prop of BASE_PROPS) {
    const pool = pools.get(poolName(prop)) ?? new Map<string, Rec>();
    pools.set(poolName(prop), pool);
    for (const raw of [...(official[prop] ?? []).filter(isObj), ...propItems(brew, prop)]) {
      // A igual nombre y fuente se cuenta el mayor
      const had = pool.get(baseLookup(raw));
      if (!had || JSON.stringify(raw).length > JSON.stringify(had).length) pool.set(baseLookup(raw), raw);
    }
  }
  let copied = 0;
  for (const prop of BASE_PROPS) {
    const pool = pools.get(poolName(prop))!;
    const sizes = new Map<Rec, number>();
    const sizeOf = (raw: Rec) => sizes.get(raw) ?? sizes.set(raw, JSON.stringify(raw).length).get(raw)!;
    for (const raw of propItems(brew, prop)) {
      // Cada eslabón de la cadena de copias se clona otra vez en el siguiente
      let size = sizeOf(raw);
      let links = 0;
      for (let at: Rec | undefined = raw; at && isObj(at._copy) && links <= 10; links++) {
        at = pool.get(baseLookup(at._copy));
        if (at) size += sizeOf(at);
      }
      copied += size * links + versionsSize(raw, size);
      if (copied > IMPORT_LIMITS.copied) return TOO_COMPLEX;
    }
  }
  return null;
}
