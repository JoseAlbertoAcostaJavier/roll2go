// «Actualizar Roll2Go»: lo que ha cambiado en la ficha de FoundryVTT respecto a lo que exportó Roll2Go, como cambios que el
// servidor sabe aplicar. Pura. Solo propone; la ventana enseña cada uno con su casilla.
import { MAX_ITEM_NAME, MAX_ITEM_WEIGHT, MAX_QUANTITY, MAX_TEMP_HP } from "@/lib/rules/dnd2024/sheet/limits";
import type { ExportItem, FoundryExport, FoundryPushChange } from "@/lib/shared/foundryExport";
import { isRec, MODULE_ID } from "./convert/context";
import { bundleSize } from "./match/aliases";
import type { ActorSnapshot } from "./snapshot";
import type { Rec } from "./types";

export type PushSection = "hp" | "hitDice" | "slots" | "uses" | "inspiration" | "conditions" | "coins" | "xp" | "prepared" | "gear";
export const PUSH_SECTIONS: readonly PushSection[] = ["hp", "hitDice", "slots", "uses", "inspiration", "conditions", "coins", "xp", "prepared", "gear"];
export type PushTag = "equipped" | "attuned";
/** `what`: clave de `lang` (`push.what.*`); `name`: el del objeto, rasgo o conjuro; `from` y `to`, ya escritos. */
export type PushLine = {
  id: string; section: PushSection; what: string; name: string | null; from: string; to: string; change: FoundryPushChange; checked: boolean;
  /** También ha cambiado en Roll2Go desde la última vez: enviarlo desharía ese cambio. */
  web: boolean;
  /** Cómo se lleva el objeto, para añadirlo a `from` y `to` en el idioma de la ventana. */
  fromTags?: PushTag[]; toTags?: PushTag[];
};
export type PushItem = { id: string; type: string; name: string; flags: Rec; system: Rec };
export type PushActor = { flags: Rec; system: Rec; statuses: string[]; items: PushItem[] };
/** Valor de cada cosa en Roll2Go y en FoundryVTT la última vez que se sincronizaron. */
export type Synced = Record<string, [roll2go: string, foundry: string]>;
export type PushState = { lines: PushLine[]; values: Synced };

// Los 14 estados de 2024, que se llaman igual en las dos fichas
const CONDITIONS = ["blinded", "charmed", "deafened", "frightened", "grappled", "incapacitated", "invisible", "paralyzed",
  "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"];
const INVENTORY = new Set(["weapon", "equipment", "consumable", "tool", "container", "loot"]);
const COINS = ["cp", "sp", "ep", "gp", "pp"] as const;

const at = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((v, k) => (isRec(v) ? v[k] : undefined), o);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
/** Entero entre 0 y `max`: lo que FoundryVTT admite y Roll2Go no (PG de más, un hechizo de Auxilio…) se queda en el tope. */
const int = (v: unknown, max = Number.MAX_SAFE_INTEGER) => Math.min(Math.max(0, Math.round(num(v))), max);
const markOf = (i: PushItem): Rec => (isRec(i.flags[MODULE_ID]) ? i.flags[MODULE_ID] : {});
const yesNo = (v: boolean) => (v ? "✓" : "—");

function readSynced(mark: Rec): Synced | null {
  try {
    const v: unknown = JSON.parse(String(mark.synced ?? "null"));
    return isRec(v) ? (v as Synced) : null;
  } catch {
    return null;
  }
}

type Draft = Omit<PushLine, "id" | "checked" | "web"> & { id: string; roll2go: unknown; foundry: unknown };

export function pushState(actor: PushActor, data: FoundryExport, snapshot: ActorSnapshot): PushState {
  const lines: PushLine[] = [];
  const values: Synced = {};
  const mark = isRec(actor.flags[MODULE_ID]) ? actor.flags[MODULE_ID] : {};
  const synced = readSynced(mark);
  // Compara tres veces: lo de ahora en cada lado y lo de la última vez. Solo sale marcado lo que cambió en la mesa y no en la web
  const add = ({ roll2go, foundry, ...line }: Draft, off = false) => {
    const now: [string, string] = [JSON.stringify(roll2go), JSON.stringify(foundry)];
    values[line.id] = now;
    if (now[0] === now[1]) return;
    const last = synced?.[line.id];
    const web = last ? last[0] !== now[0] : !synced && mark.updatedAt !== data.character.updatedAt;
    const table = last ? last[1] !== now[1] : !synced;
    lines.push({ ...line, web, checked: !off && table && !web });
  };
  const simple = (section: PushSection, what: string, name: string | null, key: string, before: number, now: number, change: FoundryPushChange) =>
    add({ id: `${what}|${key}`, section, what, name, from: String(before), to: String(now), change, roll2go: before, foundry: now });
  const sys = actor.system;
  const { state } = data;

  // PG, inspiración y agotamiento
  const hp = { current: int(at(sys, "attributes.hp.value"), data.expected.hpMax), temp: int(at(sys, "attributes.hp.temp"), MAX_TEMP_HP) };
  add({
    id: "hp", section: "hp", what: "hp", name: null, from: `${state.hp.current} + ${state.hp.temp}`, to: `${hp.current} + ${hp.temp}`,
    change: { kind: "hp", ...hp }, roll2go: [state.hp.current, state.hp.temp], foundry: [hp.current, hp.temp],
  });
  const inspiration = at(sys, "attributes.inspiration") === true;
  add({
    id: "inspiration", section: "inspiration", what: "inspiration", name: null, from: yesNo(state.inspiration), to: yesNo(inspiration),
    change: { kind: "inspiration", value: inspiration }, roll2go: state.inspiration, foundry: inspiration,
  });
  const exhaustion = int(at(sys, "attributes.exhaustion"), 6);
  simple("conditions", "exhaustion", null, "", state.exhaustion, exhaustion, { kind: "exhaustion", level: exhaustion });

  // Estados: solo los que existen en las dos fichas. Al importar no se traen, así que uno que solo está en Roll2Go no es, sin
  // más datos, que se haya quitado en la mesa
  for (const key of CONDITIONS) {
    const [before, now] = [state.conditions.includes(key), actor.statuses.includes(key)];
    const id = `condition|${key}`;
    add({
      id, section: "conditions", what: `condition.${key}`, name: null, from: yesNo(before), to: yesNo(now),
      change: { kind: "condition", key, active: now }, roll2go: before, foundry: now,
    }, !now && !synced?.[id]);
  }

  // Monedas y PX (estos, solo hacia arriba)
  const coins = Object.fromEntries(COINS.map((c) => [c, int(at(sys, `currency.${c}`))])) as FoundryExport["coins"];
  const text = (x: FoundryExport["coins"]) => COINS.filter((c) => x[c]).map((c) => `${x[c]} ${c}`).join(", ") || "0";
  add({
    id: "coins", section: "coins", what: "coins", name: null, from: text(data.coins), to: text(coins),
    change: { kind: "coins", coins }, roll2go: COINS.map((c) => data.coins[c]), foundry: COINS.map((c) => coins[c]),
  });
  const xp = int(at(sys, "details.xp.value"));
  if (xp >= state.xp) simple("xp", "xp", null, "", state.xp, xp, { kind: "xp", value: xp });

  // Espacios: dnd5e guarda los que quedan; Roll2Go, los gastados
  const levels = { ...data.expected.slots.levels, ...(data.expected.slots.pact ? { pact: data.expected.slots.pact.count } : {}) };
  for (const [level, max] of Object.entries(levels)) {
    const slot = at(sys, `spells.${level === "pact" ? "pact" : `spell${level}`}`);
    if (!isRec(slot)) continue;
    const used = int(num(slot.max) - num(slot.value), max);
    simple("slots", level === "pact" ? "slotPact" : "slot", level, level, state.slotsUsed[level] ?? 0, used, { kind: "slot", level, used });
  }

  // Lo que puso el módulo. De un objeto duplicado en FoundryVTT, el primero es el importado; el resto, y lo que viene de otro
  // personaje importado, son nuevos
  const inventory = new Map(data.inventory.map((l) => [l.instanceId, l]));
  const spells = new Map(data.spells.map((s) => [s.instanceId, s]));
  const classes = new Map(data.classes.map((c) => [c.instanceId, c.level]));
  const uses = new Map(data.entries.flatMap((e) => e.uses ?? []).filter((u) => !u.formula).map((u) => [u.key, u]));
  const present = new Set<string>();
  const fresh: PushItem[] = [];
  for (const item of actor.items) {
    const own = markOf(item);
    const id = typeof own.instanceId === "string" ? own.instanceId : null;
    if (INVENTORY.has(item.type) && (!id || present.has(id) || (!inventory.has(id) && !snapshot.importedLines.includes(id)))) {
      fresh.push(item);
      continue;
    }
    if (!id || present.has(id)) continue;
    present.add(id);
    const level = classes.get(id);
    if (item.type === "class" && level !== undefined) {
      const spent = int(at(item.system, "hd.spent"), level);
      simple("hitDice", "hitDice", item.name, id, state.hitDiceUsed[id] ?? 0, spent, { kind: "hitDice", classId: id, used: spent });
    }
    const use = typeof own.useKey === "string" ? uses.get(own.useKey) : undefined;
    if (use) {
      const spent = int(at(item.system, "uses.spent"), use.max);
      simple("uses", "use", item.name, use.key, use.used, spent, { kind: "featureUse", key: use.key, used: spent });
    }
    const spell = item.type === "spell" ? spells.get(id) : undefined;
    if (spell?.uses?.key) {
      const spent = int(at(item.system, "uses.spent"), spell.uses.max);
      simple("uses", "use", item.name, `${id}|${spell.uses.key}`, spell.uses.used, spent, { kind: "spellUse", key: spell.uses.key, used: spent });
    }
    if (spell?.canPrepare && spell.caster) {
      const [before, now] = [spell.prepared === "prepared", num(item.system.prepared) >= 1];
      add({
        id: `prepared|${id}`, section: "prepared", what: "prepared", name: item.name, from: yesNo(before), to: yesNo(now),
        change: { kind: "prepare", caster: spell.caster, spell: { book: spell.bookId, key: spell.key }, prepared: now }, roll2go: before, foundry: now,
      });
    }
    const line = inventory.get(id);
    if (line && INVENTORY.has(item.type)) add(gearLine(item, line));
  }

  // Inventario quitado en FoundryVTT: sin marcar, para no borrarlo sin querer
  for (const line of data.inventory) {
    if (present.has(line.instanceId) || !snapshot.importedLines.includes(line.instanceId)) continue;
    add({
      id: `removed|${line.instanceId}`, section: "gear", what: "removed", name: line.name, from: `×${line.quantity}`, to: "—",
      change: { kind: "itemRemove", line: line.instanceId }, roll2go: 1, foundry: 0,
    }, true);
  }
  // Inventario añadido en FoundryVTT
  for (const item of fresh) {
    const name = item.name.trim().slice(0, MAX_ITEM_NAME);
    if (!name) continue;
    const quantity = int(item.system.quantity ?? 1, MAX_QUANTITY);
    const id = `added|${item.id}`;
    values[id] = ["", "added"];
    // Sale marcado salvo que ya se decidiera no enviarlo
    lines.push({
      id, section: "gear", what: "added", name: item.name, from: "—", to: `×${quantity}`, web: false, checked: !synced?.[id],
      change: {
        kind: "itemAdd", temp: item.id, name, quantity, weight: Math.min(Math.max(0, num(at(item.system, "weight.value"))), MAX_ITEM_WEIGHT), ref: null,
        equipment: item.type === "weapon" || item.type === "equipment", equipped: item.system.equipped === true, attuned: item.system.attuned === true,
      },
    });
  }
  return { lines, values };
}

/** Cantidad, usos y cómo se lleva un objeto importado, en las unidades de Roll2Go. */
function gearLine(item: PushItem, line: ExportItem): Draft {
  // «Arrows (20)» es una unidad en Roll2Go y veinte en FoundryVTT: un paquete empezado sigue siendo un paquete
  const size = line.entry ? bundleSize(line.entry.name) : 1;
  const units = int(item.system.quantity, MAX_QUANTITY);
  const worn = item.type !== "loot";
  const now = {
    quantity: Math.ceil(units / size),
    equipped: worn && (line.canEquip !== false || line.equipped) ? item.system.equipped === true : line.equipped,
    attuned: worn ? item.system.attuned === true : line.attuned,
    used: line.uses?.used ?? 0,
  };
  if (line.uses && isRec(item.system.uses)) {
    now.used = int(item.system.uses.spent, line.uses.max);
    // Como la ficha: al agotar una unidad de usos, esa unidad se gasta
    if (line.uses.kind === "uses" && now.used >= line.uses.max && now.quantity > 1) Object.assign(now, { used: 0, quantity: now.quantity - 1 });
  }
  const was = { quantity: line.quantity, equipped: line.equipped, attuned: line.attuned, used: line.uses?.used ?? 0 };
  const keys = ["quantity", "equipped", "attuned", "used"] as const;
  const tags = (x: typeof now) => (["equipped", "attuned"] as const).filter((k) => x[k]);
  const write = (n: number, used: number) => `×${n}${line.uses ? ` (${line.uses.max - used}/${line.uses.max})` : ""}`;
  return {
    id: `item|${line.instanceId}`, section: "gear", what: "item", name: item.name,
    from: write(line.quantity * size, was.used), to: write(now.quantity === was.quantity ? line.quantity * size : units, now.used), fromTags: tags(was), toTags: tags(now),
    change: { kind: "itemUpdate", line: line.instanceId, ...Object.fromEntries(keys.filter((k) => now[k] !== was[k]).map((k) => [k, now[k]])) },
    roll2go: keys.map((k) => was[k]), foundry: keys.map((k) => now[k]),
  };
}

export const pushLines = (actor: PushActor, data: FoundryExport, snapshot: ActorSnapshot): PushLine[] => pushState(actor, data, snapshot).lines;

/**
 * Lo que se guarda tras importar o enviar. Lo que coincide queda al día; lo que no, sigue como estaba (así no se olvida que
 * cambió en la mesa), salvo lo de `declined`: el jugador lo vio y no quiso enviarlo.
 */
export function nextSynced({ values }: PushState, before: Synced | null, declined: ReadonlySet<string> = new Set()): Synced {
  return Object.fromEntries(Object.entries(values).flatMap(([id, now]) => {
    if (now[0] === now[1] || declined.has(id)) return [[id, now]];
    if (before?.[id]) return [[id, before[id]]];
    // Un objeto añadido en FoundryVTT está pendiente hasta que se envíe o se descarte
    return id.startsWith("added|") ? [] : [[id, now]];
  }));
}

export const syncedOf = (actor: Pick<PushActor, "flags">): Synced | null => readSynced(isRec(actor.flags[MODULE_ID]) ? actor.flags[MODULE_ID] : {});
