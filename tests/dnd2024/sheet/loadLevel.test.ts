import { describe, expect, it } from "vitest";
import { isArmorType, loadLevel } from "@/lib/rules/dnd2024/sheet/inventoryTable";

describe("loadLevel", () => {
  it("holgada, cerca del límite (80 %) o pasada; la barra no pasa del 100 %", () => {
    expect(loadLevel(30, 150)).toEqual({ ratio: 0.2, tone: "ok" });
    expect(loadLevel(120, 150).tone).toBe("near");
    expect(loadLevel(200, 150)).toEqual({ ratio: 1, tone: "over" });
  });
  it("sin capacidad: vacía si no lleva nada, pasada si lleva algo", () => {
    expect(loadLevel(0, 0)).toEqual({ ratio: 0, tone: "ok" });
    expect(loadLevel(5, 0).tone).toBe("over");
  });
});

describe("isArmorType", () => {
  it("armaduras y escudos, con o sin libro", () => {
    expect(isArmorType("HA")).toBe(true);
    expect(isArmorType("S|XPHB")).toBe(true);
    expect(isArmorType("M")).toBe(false);
    expect(isArmorType("SCF")).toBe(false);
    expect(isArmorType(null)).toBe(false);
  });
});
