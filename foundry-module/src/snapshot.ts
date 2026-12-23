// Foto de la ficha de FoundryVTT antes de reimportar: qué puso el módulo, si se ha tocado y cómo va la partida. Pura.
import type { Origin } from "./apply";
import { isRec, MODULE_ID } from "./convert/context";
import { fingerprint } from "./fingerprint";
import { SECTIONS, type Rec, type Section } from "./types";

export type ItemState = {
  spent: number | null; quantity: number; equipped: boolean; attuned: boolean; container: string | null; prepared: number | null;
  /** Dados de golpe gastados, en las clases. */
  hdSpent: number | null;
};
/** `sent`: huella de lo que envió el módulo, para saber si Roll2Go ha cambiado; `hash`: de lo que guardó FoundryVTT. */
export type ImportedItem = {
  id: string; type: string; name: string; instanceId: string; section: Section;
  /** Marcas de todos los módulos e icono, que se conservan al actualizar. */
  flags: Rec; img: string | null;
  /** Se creó en FoundryVTT y se envió a Roll2Go: lo de Foundry manda. */
  pushed: boolean; sent: string | null; hash: string | null; edited: boolean; state: ItemState;
};
export type ActorSnapshot = {
  origin: Origin | null;
  /** Una importación anterior se cortó a medias. */
  pending: boolean;
  /** Lo que puso el módulo, por `instanceId`. */
  items: Map<string, ImportedItem>;
  /** Identificadores de las clases que no puso el módulo. */
  handMadeClass: string[];
  /** Hay objetos que no puso el módulo. */
  handMade: boolean;
  /** Líneas de inventario importadas alguna vez: lo borrado en FoundryVTT no vuelve. */
  importedLines: string[];
  /** Ids de todos los objetos de la ficha, también los puestos a mano. */
  allIds: string[];
  hp: { value: number; max: number; temp: number };
  /** Espacios de conjuro de dnd5e: lo que queda y el máximo, por clave («spell1», «pact»). */
  slots: Record<string, { value: number; max: number }>;
};
type SnapshotItem = { id: string; type: string; name: string; img?: string | null; flags: Rec; system: Rec; effects?: unknown[] };

const num = (v: unknown) => (typeof v === "number" ? v : 0);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);

function stateOf(system: Rec): ItemState {
  const uses = isRec(system.uses) ? system.uses : {};
  return {
    spent: typeof uses.spent === "number" ? uses.spent : null, quantity: num(system.quantity) || 1, equipped: system.equipped === true,
    attuned: system.attuned === true, container: typeof system.container === "string" ? system.container : null,
    prepared: typeof system.prepared === "number" ? system.prepared : null,
    hdSpent: isRec(system.hd) && typeof system.hd.spent === "number" ? system.hd.spent : null,
  };
}

const INVENTORY = new Set(["weapon", "equipment", "consumable", "tool", "container", "loot"]);

/** La sección de un objeto: la apuntada al importarlo o, en los de la etapa 2, la que se deduce de su `instanceId`. */
export function sectionOf(mark: Rec, type: string): Section {
  if (SECTIONS.includes(mark.section as Section)) return mark.section as Section;
  const id = String(mark.instanceId);
  if (type === "class" || type === "subclass") return "classes";
  if (type === "spell") return "spells";
  if (/^(?:species|lineage|background):/.test(id)) return "origin";
  if (INVENTORY.has(type)) return type === "weapon" ? "weapons" : "gear";
  return "features";
}

export function snapshotOf(actor: { flags: Rec; system: Rec; items: Iterable<SnapshotItem> }): ActorSnapshot {
  const flags = isRec(actor.flags[MODULE_ID]) ? actor.flags[MODULE_ID] : {};
  // Marcas de los objetos que se estaban automatizando cuando se cerró la página
  const automating = isRec(flags.automating) ? flags.automating : {};
  const items = new Map<string, ImportedItem>();
  const handMadeClass: string[] = [];
  const allIds: string[] = [];
  let handMade = false;
  for (const i of actor.items) {
    allIds.push(i.id);
    const cut = isRec(automating[i.id]) ? (automating[i.id] as Rec) : null;
    // A medio automatizar no está como lo dejó Roll2Go ni lo ha editado nadie: sin huellas, se sustituye por uno limpio
    const mark = cut ? { ...cut, sent: null, hash: null } : isRec(i.flags[MODULE_ID]) ? (i.flags[MODULE_ID] as Rec) : null;
    // No son de esta importación: la copia de un objeto importado ni lo recibido de otro personaje importado
    const foreign = !!mark && (items.has(String(mark.instanceId)) || (INVENTORY.has(i.type) && mark.pushed !== true && flags.pending !== true
      && Array.isArray(flags.lines) && !flags.lines.includes(mark.instanceId)));
    if (!mark || foreign || typeof mark.instanceId !== "string") {
      handMade = true;
      if (i.type === "class") handMadeClass.push(String(i.system.identifier ?? ""));
      continue;
    }
    const hash = typeof mark.hash === "string" ? mark.hash : null;
    items.set(mark.instanceId, {
      id: i.id, type: i.type, name: i.name, flags: { ...i.flags, [MODULE_ID]: mark }, img: i.img ?? null, pushed: mark.pushed === true, instanceId: mark.instanceId, section: sectionOf(mark, i.type), sent: typeof mark.sent === "string" ? mark.sent : null, hash, edited: !!hash && hash !== fingerprint(i), state: stateOf(i.system),
    });
  }
  const hp = isRec(actor.system.attributes) && isRec(actor.system.attributes.hp) ? actor.system.attributes.hp : {};
  return {
    origin: typeof flags.characterId === "string"
      ? { characterId: flags.characterId, url: String(flags.url ?? ""), updatedAt: String(flags.updatedAt ?? "") } : null,
    pending: flags.pending === true, items, handMadeClass, handMade, allIds,
    // Las fichas de la etapa 2 no tienen la lista: se saca del inventario importado que queda
    importedLines: Array.isArray(flags.lines) ? strings(flags.lines)
      : [...items.values()].filter((i) => i.section === "gear" || i.section === "weapons").map((i) => i.instanceId),
    hp: { value: num(hp.value), max: num(hp.max), temp: num(hp.temp) },
    slots: Object.fromEntries(Object.entries(isRec(actor.system.spells) ? actor.system.spells : {}).flatMap(([k, v]) =>
      (isRec(v) && typeof v.max === "number" ? [[k, { value: num(v.value), max: v.max }]] : []))),
  };
}

/** La ficha guardada (la huella se calcula sobre lo guardado) con los PG que calcula dnd5e. */
export function takeSnapshot(actor: FoundryActor): ActorSnapshot {
  const source = actor.toObject() as { flags?: Rec; items?: Rec[] };
  return snapshotOf({
    flags: source.flags ?? {}, system: actor.system,
    items: (source.items ?? []).map((i) => ({
      id: String(i._id), type: String(i.type), name: String(i.name), img: typeof i.img === "string" ? i.img : null, flags: (i.flags ?? {}) as Rec, system: (i.system ?? {}) as Rec,
      effects: Array.isArray(i.effects) ? i.effects : [],
    })),
  });
}
