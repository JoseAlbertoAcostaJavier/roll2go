// «Actualizar Roll2Go»: lo que ha cambiado en la ficha de FoundryVTT respecto a lo que exportó Roll2Go, como cambios que el
// servidor sabe aplicar. Pura. Solo propone; la ventana enseña cada uno con su casilla.
import type { FoundryExport, FoundryPushChange } from "@/lib/shared/foundryExport";
import { isRec, MODULE_ID } from "./convert/context";
import type { ActorSnapshot } from "./snapshot";
import type { Rec } from "./types";

export type PushSection = "hp" | "hitDice" | "slots" | "uses" | "inspiration" | "conditions" | "coins" | "xp" | "prepared" | "gear";
export const PUSH_SECTIONS: readonly PushSection[] = ["hp", "hitDice", "slots", "uses", "inspiration", "conditions", "coins", "xp", "prepared", "gear"];
/** `what`: clave de `lang` (`push.what.*`) o el nombre del objeto, rasgo o conjuro; `from` y `to`, ya escritos. */
export type PushTag = "equipped" | "attuned";
export type PushLine = {
  section: PushSection; what: string; name: string | null; from: string; to: string; change: FoundryPushChange; checked: boolean;
  /** Cómo se lleva el objeto, para añadirlo a `from` y `to` en el idioma de la ventana. */
  fromTags?: PushTag[]; toTags?: PushTag[];
};
export type PushItem = { id: string; type: string; name: string; flags: Rec; system: Rec };
export type PushActor = { flags: Rec; system: Rec; statuses: string[]; items: PushItem[] };

// Los 14 estados de 2024, que se llaman igual en las dos fichas
const CONDITIONS = new Set(["blinded", "charmed", "deafened", "frightened", "grappled", "incapacitated", "invisible", "paralyzed",
  "petrified", "poisoned", "prone", "restrained", "stunned", "unconscious"]);
const INVENTORY = new Set(["weapon", "equipment", "consumable", "tool", "container", "loot"]);
const COINS = ["cp", "sp", "ep", "gp", "pp"] as const;

const at = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((v, k) => (isRec(v) ? v[k] : undefined), o);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const markOf = (i: PushItem): Rec => (isRec(i.flags[MODULE_ID]) ? i.flags[MODULE_ID] : {});
const yesNo = (v: boolean) => (v ? "✓" : "—");

/** Conjuros con lanzador que se preparan (ni siempre preparados ni trucos): su referencia en Roll2Go. */
function preparable(data: FoundryExport) {
  return new Map(data.spells.filter((s) => s.caster && s.prepared !== "always" && s.method === "spell").map((s) => [s.instanceId, s]));
}

export function pushLines(actor: PushActor, data: FoundryExport, snapshot: ActorSnapshot): PushLine[] {
  const out: PushLine[] = [];
  const add = (section: PushSection, what: string, name: string | null, from: string, to: string, change: FoundryPushChange, checked = true) =>
    out.push({ section, what, name, from, to, change, checked });
  const sys = actor.system;
  const { state } = data;

  // PG, inspiración y agotamiento
  const hp = { current: num(at(sys, "attributes.hp.value")), temp: num(at(sys, "attributes.hp.temp")) };
  if (hp.current !== state.hp.current || hp.temp !== state.hp.temp) {
    add("hp", "hp", null, `${state.hp.current} + ${state.hp.temp}`, `${hp.current} + ${hp.temp}`, { kind: "hp", ...hp });
  }
  const inspiration = at(sys, "attributes.inspiration") === true;
  if (inspiration !== state.inspiration) add("inspiration", "inspiration", null, yesNo(state.inspiration), yesNo(inspiration), { kind: "inspiration", value: inspiration });

  // Estados: solo los que existen en las dos fichas
  const exhaustion = num(at(sys, "attributes.exhaustion"));
  if (exhaustion !== state.exhaustion) {
    add("conditions", "exhaustion", null, String(state.exhaustion), String(exhaustion), { kind: "exhaustion", level: exhaustion });
  }
  const now = new Set(actor.statuses.filter((s) => CONDITIONS.has(s)));
  for (const key of CONDITIONS) {
    const before = state.conditions.includes(key);
    // Al importar no se traen estados: uno que solo está en Roll2Go no es que se haya quitado en la mesa
    if (now.has(key) !== before) add("conditions", `condition.${key}`, null, yesNo(before), yesNo(now.has(key)), { kind: "condition", key, active: now.has(key) }, now.has(key));
  }

  // Monedas y PX (estos, solo hacia arriba)
  const coins = Object.fromEntries(COINS.map((c) => [c, num(at(sys, `currency.${c}`))])) as FoundryExport["coins"];
  if (COINS.some((c) => coins[c] !== data.coins[c])) {
    const text = (x: FoundryExport["coins"]) => COINS.filter((c) => x[c]).map((c) => `${x[c]} ${c}`).join(", ") || "0";
    add("coins", "coins", null, text(data.coins), text(coins), { kind: "coins", coins });
  }
  const xp = num(at(sys, "details.xp.value"));
  if (xp > state.xp) add("xp", "xp", null, String(state.xp), String(xp), { kind: "xp", value: xp });

  // Espacios: dnd5e guarda los que quedan; Roll2Go, los gastados
  const levels = { ...data.expected.slots.levels, ...(data.expected.slots.pact ? { pact: data.expected.slots.pact.count } : {}) };
  for (const level of Object.keys(levels)) {
    const slot = at(sys, `spells.${level === "pact" ? "pact" : `spell${level}`}`);
    if (!isRec(slot)) continue;
    const used = Math.max(0, num(slot.max) - num(slot.value));
    const before = state.slotsUsed[level] ?? 0;
    if (used !== before) add("slots", level === "pact" ? "slotPact" : "slot", level, String(before), String(used), { kind: "slot", level, used });
  }

  // Lo que puso el módulo: dados de golpe, usos, preparados y equipo
  const lines = new Map(data.inventory.map((l) => [l.instanceId, l]));
  const spells = preparable(data);
  const uses = new Map(data.entries.flatMap((e) => e.uses ?? []).filter((u) => !u.formula).map((u) => [u.key, u]));
  for (const item of actor.items) {
    const mark = markOf(item);
    const instanceId = typeof mark.instanceId === "string" ? mark.instanceId : null;
    if (!instanceId) continue;
    if (item.type === "class") {
      const spent = num(at(item.system, "hd.spent"));
      const before = state.hitDiceUsed[instanceId] ?? 0;
      if (spent !== before) add("hitDice", "hitDice", item.name, String(before), String(spent), { kind: "hitDice", classId: instanceId, used: spent });
    }
    const use = typeof mark.useKey === "string" ? uses.get(mark.useKey) : undefined;
    if (use) {
      const spent = num(at(item.system, "uses.spent"));
      if (spent !== use.used) add("uses", "use", item.name, String(use.used), String(spent), { kind: "featureUse", key: use.key, used: spent });
    }
    const spell = spells.get(instanceId);
    if (spell && item.type === "spell") {
      const prepared = num(item.system.prepared) >= 1;
      if (prepared !== (spell.prepared === "prepared")) {
        add("prepared", "prepared", item.name, yesNo(!prepared), yesNo(prepared), {
          kind: "prepare", caster: spell.caster!, spell: { book: spell.bookId, key: spell.key }, prepared,
        });
      }
    }
    const line = lines.get(instanceId);
    if (line && INVENTORY.has(item.type)) {
      const now = { quantity: num(item.system.quantity), equipped: item.system.equipped === true, attuned: item.system.attuned === true };
      const changed = (["quantity", "equipped", "attuned"] as const).filter((k) => now[k] !== line[k]);
      if (changed.length) {
        const tags = (x: typeof now) => (["equipped", "attuned"] as const).filter((k) => x[k]);
        out.push({
          section: "gear", what: "item", name: item.name, from: `×${line.quantity}`, to: `×${now.quantity}`, fromTags: tags(line), toTags: tags(now), checked: true,
          change: { kind: "itemUpdate", line: line.instanceId, ...Object.fromEntries(changed.map((k) => [k, now[k]])) },
        });
      }
    }
  }

  // Inventario quitado en Foundry: sin marcar, para no borrarlo sin querer
  const present = new Set(actor.items.map((i) => markOf(i).instanceId).filter((x): x is string => typeof x === "string"));
  for (const line of data.inventory) {
    if (present.has(line.instanceId) || !snapshot.importedLines.includes(line.instanceId)) continue;
    add("gear", "removed", line.name, `×${line.quantity}`, "—", { kind: "itemRemove", line: line.instanceId }, false);
  }
  // Inventario añadido a mano en Foundry
  for (const item of actor.items) {
    if (markOf(item).instanceId || !INVENTORY.has(item.type)) continue;
    const quantity = Math.max(0, Math.round(num(item.system.quantity) || 1));
    const weight = Math.max(0, num(at(item.system, "weight.value")));
    add("gear", "added", item.name, "—", `×${quantity}`, { kind: "itemAdd", temp: item.id, name: item.name, quantity, weight, ref: null });
  }
  return out;
}
