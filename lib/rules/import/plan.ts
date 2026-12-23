// Plan de importación: qué entradas se escriben y cuáles se borran del libro, sin tocar la base de datos.
import type { NormalizedEntry } from "./normalize";

export type ImportPlan = {
  upserts: NormalizedEntry[];
  /** Claves existentes en el libro que ya no llegan (o que `--srd-only` deja fuera). */
  deletes: string[];
};

/**
 * `existingKeys`: claves que el libro tiene ahora en la base de datos. Con `srdOnly` solo se importan las entradas
 * `srd52`; las que ya existían y quedan fuera se borran, igual que cualquiera que ya no llegue en la fuente.
 */
export function planImport(
  existingKeys: string[],
  incoming: NormalizedEntry[],
  opts: { srdOnly: boolean },
): ImportPlan {
  const upserts = opts.srdOnly ? incoming.filter((e) => e.srd52) : incoming;
  const keep = new Set(upserts.map((e) => e.key));
  return { upserts, deletes: existingKeys.filter((k) => !keep.has(k)) };
}

export type StoredFoundry = { key: string; foundry?: unknown; traits?: string[] };

/**
 * Datos de FoundryVTT y nombres de rasgos que cambian en las entradas que el libro ya tiene, sin crear ni borrar ninguna. Lo que
 * no llega en la fuente se queda como está.
 */
export function planFoundry(existing: StoredFoundry[], incoming: NormalizedEntry[], foundry: ReadonlyMap<string, object>): StoredFoundry[] {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const byKey = new Map(incoming.map((e) => [e.key, e]));
  return existing.flatMap((had) => {
    const entry = byKey.get(had.key);
    if (!entry) return [];
    const data = foundry.get(had.key);
    // Los monstruos también tienen `traits`, con otra forma
    const traits = entry.kind === "species" ? (entry.data as { traits?: string[] }).traits : undefined;
    const change: StoredFoundry = {
      key: had.key, ...(data && !same(data, had.foundry) ? { foundry: data } : {}), ...(traits && !same(traits, had.traits) ? { traits } : {}),
    };
    return Object.keys(change).length > 1 ? [change] : [];
  });
}
