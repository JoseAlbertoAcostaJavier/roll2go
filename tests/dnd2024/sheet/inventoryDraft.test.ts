import { describe, expect, it } from "vitest";
import { draftEquip, draftMove, draftRemove, draftUpdate, inventoryDiff } from "@/lib/rules/dnd2024/sheet/inventoryDraft";
import type { ItemInfo } from "@/lib/rules/dnd2024/sheet/inventoryTable";
import type { Inventory, InventoryItem } from "@/lib/rules/dnd2024/sheet/sheet";

const line = (id: string, extra: Partial<InventoryItem> = {}): InventoryItem => ({ id, ref: null, name: id, quantity: 1, equipped: false, notes: "", ...extra });
const inv: Inventory = {
  items: [line("cuero", { equipped: true }), line("placas"), line("mochila"), line("cuerda", { container: "mochila" }), line("daga", { equipped: true })],
  coins: { cp: 0, sp: 0, ep: 0, gp: 5, pp: 0 }, other: "",
};
const info = { cuero: { type: "LA" }, placas: { type: "HA" }, daga: { type: "M" } } as unknown as Record<string, ItemInfo>;

describe("inventoryDiff", () => {
  it("sin cambios no envía nada", () => {
    expect(inventoryDiff(inv, inv)).toEqual([]);
    expect(inventoryDiff(inv, draftEquip(draftEquip(inv, info, "daga", false), info, "daga", true))).toEqual([]);
  });
  it("cambiar de armadura desequipa la otra antes de equipar", () => {
    expect(inventoryDiff(inv, draftEquip(inv, info, "placas", true))).toEqual([
      { op: "update", id: "cuero", equipped: false }, { op: "update", id: "placas", equipped: true },
    ]);
  });
  it("quitar un contenedor suelta lo de dentro sin más operaciones", () => {
    const next = draftRemove(inv, "mochila");
    expect(next.items.find((i) => i.id === "cuerda")?.container).toBeNull();
    expect(inventoryDiff(inv, next)).toEqual([{ op: "remove", id: "mochila" }]);
  });
  it("guardar algo equipado lo mueve (el servidor lo desequipa) y junta cantidad y notas", () => {
    const next = draftUpdate(draftMove(inv, "daga", "mochila"), "daga", { quantity: 2, notes: "x" });
    expect(inventoryDiff(inv, next)).toEqual([
      { op: "move", id: "daga", container: "mochila" }, { op: "update", id: "daga", quantity: 2, notes: "x" },
    ]);
  });
  it("la mejora cambia el nombre y va con la cantidad", () => {
    const next = draftUpdate(draftUpdate(inv, "daga", { bonus: 1 }), "daga", { bonus: 2, quantity: 3 });
    expect(next.items.find((i) => i.id === "daga")).toMatchObject({ name: "daga +2", bonus: 2 });
    expect(inventoryDiff(inv, next)).toEqual([{ op: "update", id: "daga", quantity: 3, bonus: 2 }]);
    expect(inventoryDiff(inv, draftUpdate(next, "daga", { bonus: undefined, quantity: 1 }))).toEqual([]);
    expect(inventoryDiff(next, draftUpdate(next, "daga", { bonus: undefined }))).toEqual([{ op: "update", id: "daga", bonus: 0 }]);
  });
  it("las monedas van en una sola operación", () => {
    const coins = { ...inv.coins, gp: 9 };
    expect(inventoryDiff(inv, { ...inv, coins })).toEqual([{ op: "coins", coins }]);
  });
});
