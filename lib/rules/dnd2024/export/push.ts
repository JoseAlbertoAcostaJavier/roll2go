// Cambios que llegan desde FoundryVTT («Actualizar Roll2Go»). Cada uno se traduce a la operación que ya usa la ficha y se
// valida con ella; el primero que no vale para todo y no se guarda nada. Puro: el servicio carga la hoja y guarda.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import type { FoundryPushChange } from "@/lib/shared/foundryExport";
import { derive } from "../derive";
import { MAX_XP } from "../creation/validateSheet";
import { applyHp, applyInventoryOp, MAX_ITEMS } from "../sheet/edits";
import { hitDicePools } from "../sheet/rest";
import type { Dnd2024SheetV2 } from "../sheet/sheet";
import { applyStatus, type StatusCtx } from "../sheet/status";
import { applySpellOp, type SpellOpCtx } from "../spells/spellOps";

/** Cambios por envío. */
export const MAX_PUSH_CHANGES = 200;

export type PushCtx = {
  maxHp: number;
  status: StatusCtx;
  spells: SpellOpCtx;
  resolveItem: (ref: Ref) => CatalogEntry | null;
  /** Id de línea de un objeto añadido en FoundryVTT: siempre el mismo para el mismo objeto, así repetir un envío no lo duplica. */
  lineId: (temp: string) => string;
};
export type PushResult = { ok: true; sheet: Dnd2024SheetV2; added: Record<string, string> } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Lo que necesitan las operaciones de la ficha, calculado sobre la hoja guardada. */
export function pushContext(
  sheet: Dnd2024SheetV2, entries: Map<string, CatalogEntry>, resolveItem: (ref: Ref) => CatalogEntry | null, lineId: (temp: string) => string,
): PushCtx {
  const d = derive(sheet, entries);
  const uses = new Map(d.featureUses.map((u) => [u.key, u.max]));
  const pools = new Map(hitDicePools(sheet, entries).map((p) => [p.classKey, p.total]));
  return {
    maxHp: d.hp.max, resolveItem, lineId,
    status: { useMax: (key) => uses.get(key) ?? null, hitDiceTotal: (key) => pools.get(key) ?? null },
    spells: {
      blocks: d.spells.blocks, slots: d.spells.slots, other: d.spells.other, proficiencyBonus: d.proficiencyBonus,
      resolve: (r) => entries.get(`${r.book}:${r.key}`) ?? null,
    },
  };
}

/** «libro:clave@origen» (un `instanceId` de lo exportado) → la referencia. */
function refOf(instanceId: unknown): Ref | null {
  if (typeof instanceId !== "string") return null;
  const m = /^([^:@]+):([^@]+)@/.exec(instanceId);
  return m ? { book: m[1], key: m[2] } : null;
}

type Step = { ok: true; sheet: Dnd2024SheetV2 } | { ok: false; error: string };

function addItem(sheet: Dnd2024SheetV2, c: Obj, ctx: PushCtx, added: Record<string, string>): Step {
  if (typeof c.temp !== "string" || !c.temp || c.temp.length > 64 || Object.hasOwn(added, c.temp)) return fail("Petición no válida.");
  const id = ctx.lineId(c.temp);
  const { items } = sheet.inventory;
  added[c.temp] = id;
  // Ya se añadió en un envío cuya respuesta no llegó
  if (items.some((i) => i.id === id)) return { ok: true, sheet };
  if (items.length >= MAX_ITEMS) return fail(`El inventario admite ${MAX_ITEMS} líneas como máximo.`);
  // Sobre un inventario vacío para que no se sume a otra línea: dos objetos de FoundryVTT no pueden compartir una
  const alone = applyInventoryOp(
    { ...sheet, inventory: { ...sheet.inventory, items: [] } },
    { op: "add", ...(c.ref ? { ref: c.ref } : { name: c.name, weight: c.weight, equipment: c.equipment === true }), quantity: c.quantity },
    ctx.resolveItem, () => id,
  );
  if (!alone.ok) return alone;
  let next: Dnd2024SheetV2 = { ...sheet, inventory: { ...sheet.inventory, items: [...items, ...alone.sheet.inventory.items] } };
  // Lo que la ficha no admite (equipar una piedra, un cuarto objeto sintonizado) no impide añadirlo
  for (const how of ["equipped", "attuned"] as const) {
    if (c[how] !== true) continue;
    const r = applyInventoryOp(next, { op: "update", id, [how]: true }, ctx.resolveItem, () => "");
    if (r.ok) next = r.sheet;
  }
  return { ok: true, sheet: next };
}

// Lo que libera sitio (dejar de preparar, soltar, quitar) va antes: si no, un cambio dentro del límite se rechazaría
const frees = (c: Obj) => (c.kind === "prepare" && c.prepared === false) || c.kind === "itemRemove"
  || (c.kind === "itemUpdate" && (c.attuned === false || c.equipped === false));

/** Nombre de lo que falla, para que el jugador sepa qué desmarcar. */
function nameOf(sheet: Dnd2024SheetV2, c: Obj, ctx: PushCtx): string {
  if (c.kind === "itemAdd") return typeof c.name === "string" ? c.name.slice(0, 80) : "";
  if (c.kind === "itemUpdate" || c.kind === "itemRemove") return sheet.inventory.items.find((i) => i.id === c.line)?.name ?? "";
  if (c.kind === "prepare" && isObj(c.spell) && typeof c.spell.book === "string" && typeof c.spell.key === "string") {
    const e = ctx.spells.resolve({ book: c.spell.book, key: c.spell.key });
    return e ? e.nameEs || e.name : "";
  }
  return "";
}

function applyOne(sheet: Dnd2024SheetV2, c: Obj, ctx: PushCtx, added: Record<string, string>): Step {
  const status = (op: Obj) => applyStatus(sheet, op, ctx.status);
  // Solo se crean líneas en «itemAdd», con su propio id
  const inventory = (op: Obj) => applyInventoryOp(sheet, op, ctx.resolveItem, () => "");
  switch (c.kind) {
    case "hp": return applyHp(sheet, { current: c.current, temp: c.temp }, ctx.maxHp);
    case "inspiration": return status({ op: "inspiration", value: c.value });
    case "condition": return status({ op: "condition", key: c.key, active: c.active });
    case "exhaustion": return status({ op: "exhaustion", level: c.level });
    case "featureUse": return status({ op: "featureUse", key: c.key, used: c.used });
    case "hitDice": {
      const cls = refOf(c.classId);
      return cls ? status({ op: "hitDice", key: `${cls.book}:${cls.key}`, used: c.used }) : fail("Clase no válida.");
    }
    case "slot": return applySpellOp(sheet, { op: "slot", level: c.level, used: c.used }, ctx.spells);
    case "spellUse": return applySpellOp(sheet, { op: "limited", key: c.key, used: c.used }, ctx.spells);
    case "prepare": {
      const cls = refOf(c.caster);
      if (!cls || typeof c.prepared !== "boolean") return fail("Petición no válida.");
      return applySpellOp(sheet, { op: c.prepared ? "prepare" : "unprepare", class: cls, ref: c.spell }, ctx.spells);
    }
    case "coins": return inventory({ op: "coins", coins: c.coins });
    case "xp": {
      // Solo hacia arriba: bajarlos desde la mesa desharía un reparto del director
      if (typeof c.value !== "number" || !Number.isInteger(c.value) || c.value > MAX_XP) return fail("PX no válidos.");
      if (c.value < (sheet.xp ?? 0)) return fail("Desde FoundryVTT solo se pueden subir los PX.");
      return { ok: true, sheet: { ...sheet, xp: c.value } };
    }
    case "itemUpdate": {
      if (typeof c.line !== "string" || !sheet.inventory.items.some((i) => i.id === c.line)) return fail("Ese objeto no está en la ficha.");
      return inventory({ op: "update", id: c.line, quantity: c.quantity, equipped: c.equipped, attuned: c.attuned, used: c.used });
    }
    case "itemRemove": {
      if (typeof c.line !== "string" || !sheet.inventory.items.some((i) => i.id === c.line)) return fail("Ese objeto no está en la ficha.");
      return inventory({ op: "remove", id: c.line });
    }
    case "itemAdd": return addItem(sheet, c, ctx, added);
    default: return fail("Cambio no permitido.");
  }
}

export function applyPush(sheet: Dnd2024SheetV2, changes: unknown, ctx: PushCtx): PushResult {
  if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX_PUSH_CHANGES) return fail("Petición no válida.");
  const added: Record<string, string> = {};
  let next = sheet;
  if (!changes.every(isObj)) return fail("Petición no válida.");
  for (const c of [...changes.filter(frees), ...changes.filter((x) => !frees(x))]) {
    const r = applyOne(next, c, ctx, added);
    if (!r.ok) {
      const name = nameOf(next, c, ctx);
      return fail(name && !r.error.startsWith(name) ? `${name}: ${r.error}` : r.error);
    }
    next = r.sheet;
  }
  return { ok: true, sheet: next, added };
}

export type { FoundryPushChange };
