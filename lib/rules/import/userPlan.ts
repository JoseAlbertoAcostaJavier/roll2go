// Qué hacer con cada cosa de un archivo según lo que ya hay en el libro propio en el que se importa. Módulo puro.
import { createHash } from "node:crypto";
import type { UnitState } from "@/lib/shared/bookImport";
import type { BrewEntry, ConvertedBrew, ImportUnit } from "./brew";

export type EntryOrigin = { source: string; hash: string; edited?: boolean; replaced?: boolean };
/** Una entrada que ya está en el libro. Sin `origin`, la ha hecho el usuario a mano. */
export type StoredEntry = { key: string; superseded: boolean; parent: string | null; origin?: EntryOrigin };

export type UserPlan = {
  /** Estado de cada unidad, por su clave. */
  states: Map<string, UnitState>;
  /** Motivo de las bloqueadas. */
  reasons: Map<string, string>;
  write: BrewEntry[];
  /** Marcadas y sin cambios: se vuelven a enlazar, por si lo que nombran ha llegado después. */
  relink: BrewEntry[];
  /** Ya no vienen: se conservan, pero dejan de ofrecerse. */
  replace: string[];
  /** Vuelven a venir y se quedan con los datos que tenían. */
  restore: string[];
  /** Unidades que el usuario ha dejado sin marcar. */
  skipped: string[];
};

const NO_PARENT: Partial<Record<string, string>> = {
  subclass: "La clase a la que pertenece no está en Roll2Go ni en tus libros.",
  lineage: "La especie a la que pertenece no está en Roll2Go ni en tus libros.",
};
const TAKEN = "En este libro ya hay algo igual que no viene de este archivo.";

/** Propiedades ordenadas: dos entradas iguales dan siempre el mismo texto. */
function canonical(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(canonical);
  if (typeof v !== "object" || v === null) return v;
  return Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, x]) => [k, canonical(x)]);
}

/** Huella de una entrada tal como llega del archivo, antes de enlazarla. */
export const entryHash = (e: BrewEntry): string => createHash("sha256").update(JSON.stringify(canonical(e))).digest("base64url");

type EntryState = "new" | "changed" | "conflict" | "same" | "taken";

/**
 * `available`: si la clase o especie de esa clave está en otro libro que se pueda usar. `selected`: unidades marcadas (`null`,
 * todas). `useNew`: unidades en las que lo nuevo sustituye a lo que el usuario había editado.
 */
export function planUserImport({ converted, stored, available, selected, useNew }: {
  converted: ConvertedBrew; stored: StoredEntry[]; available: (key: string) => boolean;
  selected: ReadonlySet<string> | null; useNew: ReadonlySet<string>;
}): UserPlan {
  const { entries, units } = converted;
  const had = new Map(stored.map((s) => [s.key, s]));
  const stateOf = (e: BrewEntry): EntryState => {
    const s = had.get(e.key);
    if (!s) return "new";
    if (s.origin?.source.toLowerCase() !== e.source.toLowerCase()) return "taken";
    if (s.origin.hash === entryHash(e)) return "same";
    return s.origin.edited ? "conflict" : "changed";
  };
  const keysOf = (u: ImportUnit) => [u.key, ...u.children];
  const entryStates = new Map(units.flatMap(keysOf).map((k) => [k, stateOf(entries.get(k)!)]));

  const states = new Map<string, UnitState>();
  const reasons = new Map<string, string>();
  const reachable = (key: string) => had.has(key) || available(key);
  // Primero lo que no depende de nada: una subclase necesita saber si su clase se puede importar
  for (const u of [...units].sort((a, b) => Number(!!a.requires) - Number(!!b.requires))) {
    const each = keysOf(u).map((k) => entryStates.get(k)!);
    const orphan = !!u.requires && !reachable(u.requires) && (!states.has(u.requires) || states.get(u.requires) === "blocked");
    if (each.includes("taken") || orphan) {
      states.set(u.key, "blocked");
      reasons.set(u.key, orphan ? (NO_PARENT[u.kind] ?? "Falta aquello de lo que depende.") : TAKEN);
    } else {
      const fresh = each[0] === "new";
      states.set(u.key, fresh ? "new" : each.includes("conflict") ? "conflict" : each.every((s) => s === "same") ? "same" : "changed");
    }
  }

  const isOn = (key: string) => states.get(key) !== "blocked" && (!selected || selected.has(key));
  const write: BrewEntry[] = [];
  const relink: BrewEntry[] = [];
  const restore: string[] = [];
  const skipped: string[] = [];
  const untouched = new Set<string>();
  for (const u of units) {
    if (states.get(u.key) === "blocked") continue;
    if (!isOn(u.key)) {
      skipped.push(u.key);
      untouched.add(u.key);
      continue;
    }
    // Su clase está en el archivo sin marcar y no está en ningún otro sitio
    if (u.requires && !reachable(u.requires) && !isOn(u.requires)) continue;
    for (const k of keysOf(u)) {
      const state = entryStates.get(k)!;
      if (state === "new" || state === "changed" || (state === "conflict" && useNew.has(u.key))) write.push(entries.get(k)!);
      else {
        const origin = had.get(k)?.origin;
        if (state === "same" && !origin?.edited) relink.push(entries.get(k)!);
        if (origin?.replaced) restore.push(k);
      }
    }
  }

  const sources = new Set(converted.sources.map((s) => s.id.toLowerCase()));
  const failed = new Set(converted.failed);
  const replace = stored.filter((s) => s.origin && sources.has(s.origin.source.toLowerCase()) && !s.origin.replaced
    && !entries.has(s.key) && !failed.has(s.key) && !(s.parent && untouched.has(s.parent))).map((s) => s.key);
  return { states, reasons, write, relink, replace, restore, skipped };
}
