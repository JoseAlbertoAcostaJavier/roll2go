// Qué rasgos da la especie del personaje y de dónde sale cada uno: del compendio, de Roll2Go o del legado. Funciones puras.
import type { ExportEntry, ExportTrait, ExportUse } from "@/lib/shared/foundryExport";
import { isRec, slug } from "./convert/context";
import { traitId } from "./convert/entries";
import { normalize } from "./match/aliases";
import type { Granted, Matches } from "./match/match";
import type { ActorSnapshot } from "./snapshot";

// Contador de la especie que Roll2Go guarda sin nombre de rasgo
const MAIN_TRAIT: Record<string, string> = { "species:orc|xphb": "relentless-endurance" };

export type SpeciesParts = {
  species?: ExportEntry; lineage?: ExportEntry;
  /** Los que concede el documento del compendio, si la especie está en él. */
  granted: Granted[];
  /** Todos los de Roll2Go, con los datos del legado que mejoran a alguno (el aliento del dracónido). */
  traits: ExportTrait[];
  /** Lo que sabe Roll2Go de un rasgo del compendio. */
  traitOf: (name: string) => ExportTrait | undefined;
  /** Los que crea Roll2Go porque la especie no está en el compendio. */
  own: ExportTrait[];
  /** Datos del legado que no son de ningún rasgo de la especie: van al propio legado. */
  lineageData: unknown;
  /** Contadores por rasgo («healing-hands»). */
  uses: Map<string, ExportUse>;
};

export function speciesParts(entries: ExportEntry[], matches: Matches, allGranted: Granted[]): SpeciesParts {
  const species = entries.find((e) => e.kind === "species");
  const lineage = entries.find((e) => e.kind === "lineage");
  const granted = allGranted.filter((g) => g.from === species?.instanceId);
  const byLineage = new Map((lineage?.traits ?? []).map((t) => [slug(t.name), t.foundry]));
  const traits = (species?.traits ?? []).map((t) => ({ ...t, foundry: byLineage.get(slug(t.name)) ?? t.foundry }));
  // El legado ya cuenta ese rasgo: «Elven Lineage (Drow)»
  const told = isRec(lineage?.data) ? normalize(String(lineage.data.traitName ?? "")) : "";
  const isTold = (name: string) => told === normalize(name) || told.startsWith(`${normalize(name)} (`);
  const own = species && !matches.has(species.instanceId) ? traits.filter((t) => !isTold(t.name)) : [];
  const placed = new Set([...granted.map((g) => slug(g.doc.source.name)), ...own.map((t) => slug(t.name))]);
  return {
    species, lineage, granted, traits, own,
    traitOf: (name) => [...traits, ...(lineage?.traits ?? [])].find((t) => slug(t.name) === slug(name)),
    lineageData: [...byLineage].find(([name]) => !placed.has(name))?.[1],
    uses: new Map((species?.uses ?? []).map((u) => [u.key.split("#")[1] ?? MAIN_TRAIT[species!.key] ?? u.key, u])),
  };
}

/** Antes estos rasgos eran un contador suelto: pasa a ser el rasgo, con su id de FoundryVTT y lo gastado. */
export function adoptCounters(actor: ActorSnapshot, { species, own, uses }: SpeciesParts): ActorSnapshot {
  const items = new Map(actor.items);
  for (const t of own) {
    const old = `${species!.instanceId}/${uses.get(slug(t.name))?.key}`;
    const id = traitId(species!, t);
    const had = items.get(old);
    if (!had || items.has(id)) continue;
    items.delete(old);
    items.set(id, { ...had, instanceId: id });
  }
  return { ...actor, items };
}
