// Borrador de «Gestionar inventario»: los cambios se preparan en la ventana y se envían juntos al guardar. Módulo puro.
import type { InventoryOp } from "./edits";
import { isArmorType, type ItemInfo } from "./inventoryTable";
import { improvedName } from "./itemBonus";
import type { Coins, Inventory, InventoryItem } from "./sheet";

type Info = Record<string, ItemInfo | undefined>;

const patch = (inv: Inventory, id: string, p: Partial<InventoryItem>): Inventory =>
  ({ ...inv, items: inv.items.map((i) => (i.id === id ? { ...i, ...p } : i)) });

// Solo se lleva una armadura y un escudo a la vez
const armorSlot = (type: string | null | undefined) => (!isArmorType(type) ? null : /^S(\||$)/.test(type!) ? "shield" : "armor");

/** Equipa (lo saca de su contenedor y quita la otra armadura o el otro escudo, como el servidor) o desequipa. */
export function draftEquip(inv: Inventory, info: Info, id: string, equipped: boolean): Inventory {
  if (!equipped) return patch(inv, id, { equipped });
  const slot = armorSlot(info[id]?.type);
  return {
    ...inv,
    items: inv.items.map((i) => (i.id === id ? { ...i, equipped, container: null }
      : slot && i.equipped && armorSlot(info[i.id]?.type) === slot ? { ...i, equipped: false } : i)),
  };
}

/** Guarda en un contenedor (deja de estar equipado) o, con `null`, lo saca. */
export const draftMove = (inv: Inventory, id: string, container: string | null): Inventory =>
  patch(inv, id, container ? { container, equipped: false } : { container });

/** Quita la línea; lo que llevaba dentro queda suelto. */
export const draftRemove = (inv: Inventory, id: string): Inventory => ({
  ...inv,
  items: inv.items.filter((i) => i.id !== id).map((i) => (i.container === id ? { ...i, container: null } : i)),
});

/** Cantidad, notas y mejora; con la mejora cambia el nombre, como en el servidor. */
export function draftUpdate(inv: Inventory, id: string, p: Pick<Partial<InventoryItem>, "quantity" | "notes" | "bonus">): Inventory {
  const line = inv.items.find((i) => i.id === id);
  return patch(inv, id, line && "bonus" in p ? { ...p, name: improvedName(line.name, line.bonus, p.bonus) } : p);
}

const COIN_KEYS: (keyof Coins)[] = ["cp", "sp", "ep", "gp", "pp"];

/** Operaciones que llevan de `before` a `after`, en un orden válido: quitar, mover, desequipar y equipar. */
export function inventoryDiff(before: Inventory, after: Inventory): InventoryOp[] {
  const kept = new Map(after.items.map((i) => [i.id, i]));
  const removed = before.items.filter((i) => !kept.has(i.id));
  const removes: InventoryOp[] = removed.map((i) => ({ op: "remove", id: i.id }));
  const moves: InventoryOp[] = [];
  const updates: InventoryOp[] = [];
  const equips: InventoryOp[] = [];
  for (const b of before.items) {
    const a = kept.get(b.id);
    if (!a) continue;
    // Al quitar su contenedor ya queda suelto
    const from = removed.some((r) => r.id === b.container) ? null : (b.container ?? null);
    const to = a.container ?? null;
    let equipped = b.equipped;
    if (from !== to) {
      moves.push({ op: "move", id: a.id, container: to });
      if (to) equipped = false;
    }
    const change = {
      ...(a.quantity !== b.quantity ? { quantity: a.quantity } : {}), ...(a.notes !== b.notes ? { notes: a.notes } : {}),
      ...(a.bonus !== b.bonus ? { bonus: a.bonus ?? (0 as const) } : {}),
    };
    if (Object.keys(change).length) updates.push({ op: "update", id: a.id, ...change });
    if (a.equipped !== equipped) (a.equipped ? equips : updates).push({ op: "update", id: a.id, equipped: a.equipped });
  }
  const coins: InventoryOp[] = COIN_KEYS.some((k) => before.coins[k] !== after.coins[k]) ? [{ op: "coins", coins: after.coins }] : [];
  return [...removes, ...moves, ...updates, ...equips, ...coins];
}
