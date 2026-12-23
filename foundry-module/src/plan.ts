// El plan de importación: todo lo que se va a crear y cambiar, decidido antes de escribir nada. Función pura.
import type { ExportEntry, ExportItem, FoundryExport } from "@/lib/shared/foundryExport";
import { actorData } from "./convert/actor";
import { classItem, classScales, identifierOf, linkSubclass, subclassItem, type ClassResult, type GrantedChild } from "./convert/classes";
import { isRec, MODULE_ID, slug, type Ctx } from "./convert/context";
import { choiceItem, customEffectItem, customItem, entryItem, grantedItem, speciesSystem, counterItem, traitId, traitItem } from "./convert/entries";
import { inventoryItem } from "./convert/gear";
import { iconFor, isGenericIcon } from "./convert/icons";
import { spellItem } from "./convert/spells";
import { normalize } from "./match/aliases";
import { choiceId, type Granted, type Matches } from "./match/match";
import { diffItems, type Change, type ImportOptions } from "./diff";
import { fingerprint } from "./fingerprint";
import { adoptCounters, speciesParts } from "./species";
import type { ActorSnapshot } from "./snapshot";
import type { Converted, ItemSource, Rec, Section } from "./types";

export type { ImportOptions } from "./diff";

export type Status = "automated" | "complete" | "manual";
/** `reasons`: claves de `lang`. En un rasgo completo, «included»: dnd5e ya lo trae dentro de otro. */
export type ReportLine = {
  /** `instanceId` de su objeto, si lo tiene. */
  id?: string;
  /** Módulo que lo automatiza. */
  by?: string;
  section: Section; name: string; status: Status; reasons: string[]; source: "compendium" | "roll2go";
};
export type ImportPlan = {
  actorUpdate: Rec;
  /** Todo lo que quiere Roll2Go, con los ids de lo que ya hay. Lo que se escribe va en `create`, `update` y `remove`. */
  items: ItemSource[];
  create: ItemSource[]; update: ItemSource[]; play: Rec[]; remove: string[]; changes: Change[];
  /** Daño que se conserva al no importar los PG: los actuales serán el nuevo máximo menos esto. */
  keepDamage: number | null;
  /** Espacios gastados que se conservan al no importarlos: lo que queda será el nuevo máximo menos esto. */
  keepSlotsUsed: Record<string, number> | null;
  /** Líneas de inventario importadas alguna vez, para el actor. */
  lines: string[];
  report: ReportLine[]; warnings: string[];
  /** Id de la clase del nivel 1, que hay que apuntar en el actor después de crearla. */
  originalClass: string | null;
};
export type Blocked = { blocked: "otherCharacter" | "hasClass" };
export const DEFAULT_OPTIONS: ImportOptions = {
  spanish: true, compendiumIcons: true, automate: true, keepEdited: true, usePrepared: true, removeMissing: false, restoreDeleted: false,
};
export type PlanInput = {
  data: FoundryExport;
  matched: { matches: Matches; granted: Granted[] };
  sections: ReadonlySet<Section>;
  options: ImportOptions;
  actor: ActorSnapshot;
  makeId: () => string;
};

/**
 * Acciones que gastan usos de un objeto que no los tiene: en la mesa darían error. Se les quita ese coste. Devuelve los ids de los
 * objetos afectados. Los costes que cita un documento del compendio por identificador son cosa suya.
 */
function dropUnknownCosts(items: ItemSource[]): Set<string> {
  const byId = new Map(items.map((i) => [String(i._id), i]));
  const hasUses = (i: ItemSource | undefined) => !!i && isRec(i.system.uses) && !!i.system.uses.max;
  const affected = new Set<string>();
  for (const item of items) {
    if (item._stats?.compendiumSource) continue;
    for (const a of Object.values((item.system.activities ?? {}) as Record<string, Rec>)) {
      const costs = a.consumption as { targets?: { type: string; target: string }[] } | undefined;
      const kept = (costs?.targets ?? []).filter((t) => t.type !== "itemUses" || hasUses(t.target ? byId.get(t.target) : item));
      if (!costs?.targets || kept.length === costs.targets.length) continue;
      costs.targets = kept;
      affected.add(String(item._id));
    }
  }
  return affected;
}

const PLACEHOLDERS = /^(?:.* subclass|subclass feature|ability score improvement|epic boon)$/;
const isFeature = (e: ExportEntry) => e.kind === "classFeature" || e.kind === "subclassFeature";

/**
 * Entradas del libro que no son un rasgo: el marcador de que se elige subclase, mejora o don (la elección ya viene aparte), la
 * introducción de la subclase y las que 5etools marca para no crear.
 */
export function hiddenEntry(e: ExportEntry, giverName: string | undefined): boolean {
  if (!isFeature(e)) return false;
  const name = normalize(e.name);
  return PLACEHOLDERS.test(name) || (e.kind === "subclassFeature" && !!giverName && normalize(giverName) === name)
    || (isRec(e.foundry) && e.foundry.isIgnored === true);
}

// Rasgos que guardan los recursos que citan los costes de 5etools
const RESOURCES: Record<string, string> = { "monk's focus": "focus point", "channel divinity": "channel divinity", "font of magic": "sorcery point",
  "combat superiority": "superiority die", "psionic power": "psionic energy die", "innate sorcery": "innate sorcery", "bardic inspiration": "bardic inspiration",
};

/** Como si no se hubiera gastado nada, si no se importan los usos. */
function unspent(x: FoundryExport): FoundryExport {
  const zero = <T extends { used: number }>(u: T): T => ({ ...u, used: 0 });
  return {
    ...x,
    entries: x.entries.map((e) => (e.uses ? { ...e, uses: e.uses.map(zero) } : e)),
    spells: x.spells.map((s) => (s.uses ? { ...s, uses: zero(s.uses) } : s)),
    inventory: x.inventory.map((i) => (i.uses ? { ...i, uses: zero(i.uses) } : i)),
  };
}

export function buildPlan(input: PlanInput): ImportPlan | Blocked {
  const { matched: { matches, granted }, sections, makeId } = input;
  if (input.actor.origin && input.actor.origin.characterId !== input.data.character.id) return { blocked: "otherCharacter" };
  // Dos clases iguales romperían el nivel; lo demás puesto a mano convive con lo importado
  if (input.actor.handMadeClass.length && sections.has("classes")) return { blocked: "hasClass" };
  const data = sections.has("uses") ? input.data : unspent(input.data);
  const byId = new Map(data.entries.map((e) => [e.instanceId, e]));
  const giverOf = (e: ExportEntry) => (e.from?.instanceId ? byId.get(e.from.instanceId) : undefined);

  // Qué rasgos se crean: sin marcadores, sin repeticiones y sin las partes que dnd5e ya trae dentro de otro
  const visible: ExportEntry[] = [];
  const included: ExportEntry[] = [];
  const firstOf = new Map<string, ExportEntry>();
  const sameAs = new Map<string, ExportEntry>();
  for (const e of data.entries) {
    const giver = giverOf(e);
    if (hiddenEntry(e, giver?.name)) continue;
    if (isFeature(e) && !matches.has(e.instanceId)) {
      const key = `${e.from?.instanceId}|${normalize(e.name)}`;
      const first = firstOf.get(key);
      if (first) {
        sameAs.set(e.key, first);
        continue;
      }
      // Con opciones elegidas se crea igual: la elección del jugador no puede perderse
      if (giver && matches.has(giver.instanceId) && giver.bookId === e.bookId && !e.chosen?.length) {
        included.push(e);
        continue;
      }
    }
    if (isFeature(e)) firstOf.set(`${e.from?.instanceId}|${normalize(e.name)}`, e);
    visible.push(e);
  }

  const parts = speciesParts(visible, matches, granted);
  const { species, lineage } = parts;
  const actor = adoptCounters(input.actor, parts);

  // Los ids, antes de convertir: los costes, los contenedores y los avances citan a otros objetos
  const itemIds = new Map<string, string>();
  // Lo que ya está en la ficha conserva su id: los accesos directos y las macros siguen funcionando
  const reserve = (instanceId: string) => void itemIds.set(instanceId, actor.items.get(instanceId)?.id ?? makeId());
  for (const e of visible) {
    reserve(e.instanceId);
    for (const c of e.chosen ?? []) reserve(choiceId(e, c.key));
  }
  for (const t of parts.own) reserve(traitId(species!, t));
  for (const x of [...granted, ...data.spells, ...data.inventory, ...data.custom, ...data.customEffects]) reserve(x.instanceId);
  const keyIds = new Map(visible.map((e) => [e.key.toLowerCase(), itemIds.get(e.instanceId)!]));
  for (const [key, first] of sameAs) keyIds.set(key.toLowerCase(), itemIds.get(first.instanceId)!);
  const withFeatures = sections.has("features");
  const resources = new Map(withFeatures ? visible.flatMap((e) => {
    const resource = RESOURCES[normalize(e.name)];
    return resource ? [[resource, itemIds.get(e.instanceId)!] as const] : [];
  }) : []);
  const casters = data.entries.filter((e) => e.kind === "class" || e.kind === "subclass");
  const books: Ctx["books"] = new Map(data.books.map((b) => [b.id, { key: b.key, name: b.name, rules: b.rules ?? "2024", own: b.license === "own" }]));
  const idOf = (e: ExportEntry) => identifierOf(e, matches.get(e.instanceId), books);
  const ctx: Ctx = {
    makeId, useSpanish: input.options.spanish, compendiumIcons: input.options.compendiumIcons, itemIds, keyIds, resources,
    scales: new Set(sections.has("classes") ? casters.flatMap((e) => [...classScales(e, matches.get(e.instanceId), books)]) : []),
    sources: new Map(casters.map((e) => [e.instanceId, `${e.kind}:${idOf(e)}`])),
    books,
  };

  const items: ItemSource[] = [];
  const report: ReportLine[] = [];
  const lineOf = new Map<string, ReportLine>();
  const origins = new Map<string, string>();
  /** Identificadores de la subclase y la clase que dan un rasgo: los que se llaman igual en dos clases no son el mismo. */
  const ownersOf = (e: ExportEntry): string[] | undefined => {
    if (!isFeature(e)) return undefined;
    const giver = giverOf(e);
    const cls = giver?.kind === "subclass" ? giverOf(giver) : undefined;
    return [giver, cls].flatMap((x) => (x && (x.kind === "class" || x.kind === "subclass") ? [idOf(x)] : []));
  };
  const push = (section: Section, { value, missing }: Converted<ItemSource>, fromCompendium: boolean, owners?: string[]) => {
    const mark = isRec(value.flags?.[MODULE_ID]) ? value.flags[MODULE_ID] : {};
    value.flags = { ...value.flags, [MODULE_ID]: { ...mark, section, ...(owners ? { owners } : {}) } };
    if (isGenericIcon(value.img)) value.img = iconFor(value);
    items.push(value);
    const line: ReportLine = {
      id: String(mark.instanceId), section, name: value.name, status: missing.length ? "manual" : "complete", reasons: missing, source: fromCompendium ? "compendium" : "roll2go",
    };
    report.push(line);
    lineOf.set(String(value._id), line);
  };

  // Clases y subclases, con los rasgos que conceden ya enlazados
  const childrenOf = (instanceId: string): GrantedChild[] => (withFeatures ? visible.flatMap((e) =>
    (e.from?.instanceId === instanceId ? [{ id: itemIds.get(e.instanceId)!, uuid: matches.get(e.instanceId)?.uuid ?? null, level: e.from.level }] : [])) : []);
  const keepOrigins = (r: ClassResult) => {
    r.origins.forEach((origin, id) => origins.set(id, origin));
    return r.value;
  };
  let originalClass: string | null = null;
  if (sections.has("classes")) {
    for (const cls of data.classes) {
      const entry = byId.get(cls.instanceId);
      if (!entry) continue;
      const match = matches.get(cls.instanceId);
      const spent = sections.has("hitDice") ? (data.state.hitDiceUsed[cls.instanceId] ?? 0) : 0;
      const item = keepOrigins(classItem(cls, entry, match, childrenOf(cls.instanceId), spent, ctx));
      push("classes", { value: item, missing: [] }, !!match);
      originalClass ??= item._id ?? null;
      const sub = cls.subclass ? byId.get(cls.subclass) : undefined;
      if (!sub) continue;
      const subMatch = matches.get(sub.instanceId);
      const subItem = keepOrigins(subclassItem(sub, subMatch, idOf(entry), childrenOf(sub.instanceId), ctx));
      linkSubclass(item, String(subItem._id), subMatch?.uuid ?? null);
      push("classes", { value: subItem, missing: [] }, !!subMatch);
    }
  }

  for (const e of visible) {
    if (e.kind === "class" || e.kind === "subclass") continue;
    const section: Section = ["species", "lineage", "background"].includes(e.kind) ? "origin" : "features";
    if (!sections.has(section)) continue;
    const match = matches.get(e.instanceId);
    const source = e === lineage && isRec(parts.lineageData) ? { ...e, foundry: { ...(isRec(e.foundry) ? e.foundry : {}), ...parts.lineageData } } : e;
    const converted = entryItem(source, match, ctx);
    if (e.kind === "species" && !match) Object.assign(converted.value.system, speciesSystem(e.data, lineage?.data));
    push(section, converted, !!match, ownersOf(e));
    for (const c of e.chosen ?? []) {
      const id = choiceId(e, c.key);
      push(section, choiceItem(id, e, c, matches.get(id), ctx), matches.has(id), ownersOf(e));
    }
    if (e === species) {
      const left = new Map(parts.uses);
      for (const g of parts.granted) {
        const id = slug(g.doc.source.name);
        const item = grantedItem(g.instanceId, e, g.doc, ctx, left.get(id), parts.traitOf(g.doc.source.name));
        left.delete(id);
        push(section, { value: item, missing: [] }, true);
      }
      for (const t of parts.own) {
        push(section, traitItem(e, t, left.get(slug(t.name)), ctx), false);
        left.delete(slug(t.name));
      }
      for (const u of left.values()) push(section, counterItem(`${e.instanceId}/${u.key}`, e, u, ctx), false);
    }
  }
  if (withFeatures) {
    for (const e of included) report.push({ section: "features", name: (ctx.useSpanish && e.nameEs) || e.name, status: "complete", reasons: ["included"], source: "compendium" });
    for (const c of data.custom) if (c.kind !== "attack") push("features", customItem(c, ctx), false);
    for (const c of data.customEffects) push("features", customEffectItem(c, ctx), false);
  }
  if (sections.has("weapons")) for (const c of data.custom) if (c.kind === "attack") push("weapons", customItem(c, ctx), false);

  const gear = (i: ExportItem) => {
    const converted = inventoryItem(i, matches.get(i.instanceId), ctx);
    const section: Section = converted.value.type === "weapon" ? "weapons" : "gear";
    if (sections.has(section)) push(section, converted, matches.has(i.instanceId));
  };
  data.inventory.forEach(gear);
  if (sections.has("spells")) for (const s of data.spells) push("spells", spellItem(s, matches.get(s.instanceId), ctx), matches.has(s.instanceId));

  for (const id of dropUnknownCosts(items)) {
    const line = lineOf.get(id)!;
    Object.assign(line, { status: "manual", reasons: [...line.reasons, "usesUnknown"] });
  }
  for (const i of items) {
    const origin = origins.get(String(i._id));
    if (origin) i.flags = { ...i.flags, dnd5e: { ...(isRec(i.flags?.dnd5e) ? i.flags.dnd5e : {}), advancementOrigin: origin, advancementRoot: origin } };
  }

  // Huella de lo que manda Roll2Go, antes de mezclar lo que manda FoundryVTT
  for (const i of items) (i.flags![MODULE_ID] as Rec).sent = fingerprint(i);
  const diff = diffItems(items, actor, sections, input.options);
  // Nada puede quedar dentro de un contenedor que no va a estar en la ficha
  const removed = new Set(diff.remove);
  const final = new Set([...actor.allIds.filter((id) => !removed.has(id)), ...diff.create.map((i) => String(i._id))]);
  for (const i of [...diff.create, ...diff.update]) if (i.system.container && !final.has(String(i.system.container))) i.system.container = null;
  const inventory = new Set(items.filter((i) => ["gear", "weapons"].includes(String((i.flags![MODULE_ID] as Rec).section)))
    .map((i) => String((i.flags![MODULE_ID] as Rec).instanceId)));
  const lines = [...new Set([...actor.importedLines, ...inventory])];
  const keepDamage = !sections.has("hp") && actor.hp.max > 0 ? Math.max(0, actor.hp.max - actor.hp.value) : null;
  // dnd5e guarda los que quedan; al subir de nivel hay que conservar los gastados
  const slotsUsed = Object.entries(actor.slots).filter(([, s]) => s.max > 0).map(([k, s]) => [k, Math.max(0, s.max - s.value)] as const);
  // Vacío también cuenta: los niveles que aparecen ahora empiezan llenos
  const keepSlotsUsed = sections.has("slots") ? null : Object.fromEntries(slotsUsed);

  const actorFields = actorData(data, sections);
  for (const name of actorFields.missing) report.push({ section: "abilities", name, status: "manual", reasons: ["tool"], source: "roll2go" });
  const translated = parts.traits.filter((t) => t.nameEs).length;
  const warnings = [
    ...(sections.has("origin") && ctx.useSpanish && translated && translated < parts.traits.length ? ["traitsNotTranslated"] : []),
    ...(sections.has("spells") && !sections.has("classes") && data.spells.some((s) => s.caster) ? ["spellsWithoutClass"] : []),
    ...(data.state.conditions.length || data.state.activeEffects.length ? ["activeState"] : []),
    ...(actor.handMade ? ["handMade"] : []), ...(actor.pending ? ["interrupted"] : []),
  ];
  return { actorUpdate: actorFields.value, items, ...diff, keepDamage, keepSlotsUsed, lines, report, warnings, originalClass };
}
