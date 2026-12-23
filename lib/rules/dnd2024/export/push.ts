// Cambios que llegan desde FoundryVTT («Actualizar Roll2Go»). Cada uno se traduce a la operación que ya usa la ficha y se
// valida con ella; el primero que no vale para todo y no se guarda nada. Puro: el servicio carga la hoja y guarda.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import type { FoundryPushChange } from "@/lib/shared/foundryExport";
import { derive } from "../derive";
import { MAX_XP } from "../creation/validateSheet";
import { applyHp, applyInventoryOp } from "../sheet/edits";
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
  newId: () => string;
};
export type PushResult = { ok: true; sheet: Dnd2024SheetV2; added: Record<string, string> } | { ok: false; error: string };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** Lo que necesitan las operaciones de la ficha, calculado sobre la hoja guardada. */
export function pushContext(
  sheet: Dnd2024SheetV2, entries: Map<string, CatalogEntry>, resolveItem: (ref: Ref) => CatalogEntry | null, newId: () => string,
): PushCtx {
  const d = derive(sheet, entries);
  const uses = new Map(d.featureUses.map((u) => [u.key, u.max]));
  const pools = new Map(hitDicePools(sheet, entries).map((p) => [p.classKey, p.total]));
  return {
    maxHp: d.hp.max, resolveItem, newId,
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

function applyOne(sheet: Dnd2024SheetV2, c: Obj, ctx: PushCtx, added: Record<string, string>): Step {
  const status = (op: Obj) => applyStatus(sheet, op, ctx.status);
  const inventory = (op: Obj, makeId = ctx.newId) => applyInventoryOp(sheet, op, ctx.resolveItem, makeId);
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
      return inventory({ op: "update", id: c.line, quantity: c.quantity, equipped: c.equipped, attuned: c.attuned });
    }
    case "itemRemove": {
      if (typeof c.line !== "string" || !sheet.inventory.items.some((i) => i.id === c.line)) return fail("Ese objeto no está en la ficha.");
      return inventory({ op: "remove", id: c.line });
    }
    case "itemAdd": {
      if (typeof c.temp !== "string" || !c.temp || Object.hasOwn(added, c.temp)) return fail("Petición no válida.");
      let created: string | null = null;
      const before = new Map(sheet.inventory.items.map((i) => [i.id, i.quantity]));
      const r = inventory(
        { op: "add", ...(c.ref ? { ref: c.ref } : { name: c.name, weight: c.weight }), quantity: c.quantity },
        () => (created = ctx.newId()),
      );
      if (!r.ok) return r;
      // Si se sumó a una línea que ya había, esa es la suya
      const line = created ?? r.sheet.inventory.items.find((i) => before.has(i.id) && i.quantity !== before.get(i.id))?.id;
      if (!line) return fail("Petición no válida.");
      added[c.temp] = line;
      return r;
    }
    default: return fail("Cambio no permitido.");
  }
}

export function applyPush(sheet: Dnd2024SheetV2, changes: unknown, ctx: PushCtx): PushResult {
  if (!Array.isArray(changes) || changes.length === 0 || changes.length > MAX_PUSH_CHANGES) return fail("Petición no válida.");
  const added: Record<string, string> = {};
  let next = sheet;
  for (const c of changes as unknown[]) {
    if (!isObj(c)) return fail("Petición no válida.");
    const r = applyOne(next, c, ctx, added);
    if (!r.ok) return r;
    next = r.sheet;
  }
  return { ok: true, sheet: next, added };
}

export type { FoundryPushChange };
