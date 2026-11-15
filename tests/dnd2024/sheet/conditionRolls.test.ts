import { describe, expect, it } from "vitest";
import { conditionRollEffect, conditionRollSummary, resolveRollMode } from "@/lib/rules/dnd2024/sheet/conditionRolls";

describe("conditionRollEffect", () => {
  it("Derribado da desventaja en los ataques, no en las pruebas", () => {
    expect(conditionRollEffect(["prone"], "attack")).toEqual({ advantage: [], disadvantage: ["Derribado"] });
    expect(conditionRollEffect(["prone"], "check")).toEqual({ advantage: [], disadvantage: [] });
  });

  it("Envenenado afecta a ataques y pruebas, también a la iniciativa", () => {
    expect(conditionRollEffect(["poisoned"], "attack").disadvantage).toEqual(["Envenenado"]);
    expect(conditionRollEffect(["poisoned"], "check").disadvantage).toEqual(["Envenenado"]);
    expect(conditionRollEffect(["poisoned"], "initiative").disadvantage).toEqual(["Envenenado"]);
  });

  it("Apresado solo afecta a las salvaciones de Destreza", () => {
    expect(conditionRollEffect(["restrained"], "save:dex").disadvantage).toEqual(["Apresado"]);
    expect(conditionRollEffect(["restrained"], "save:wis").disadvantage).toEqual([]);
  });

  it("Invisible da ventaja en ataques e iniciativa", () => {
    expect(conditionRollEffect(["invisible"], "attack").advantage).toEqual(["Invisible"]);
    expect(conditionRollEffect(["invisible"], "initiative").advantage).toEqual(["Invisible"]);
  });

  it("sin tipo de tirada (daño) no hay efecto", () => {
    expect(conditionRollEffect(["prone", "poisoned"], undefined)).toEqual({ advantage: [], disadvantage: [] });
  });
});

describe("conditionRollSummary", () => {
  it("resume solo los estados que cambian tiradas", () => {
    expect(conditionRollSummary(["prone", "charmed", "invisible"])).toEqual([
      "Derribado: desventaja en ataques",
      "Invisible: ventaja en ataques e iniciativa",
    ]);
  });
});

describe("resolveRollMode", () => {
  it("aplica la desventaja del estado aunque el modo sea normal", () => {
    expect(resolveRollMode("normal", { advantage: [], disadvantage: ["Derribado"] })).toEqual({ mode: "disadvantage", reasons: ["Derribado"] });
  });

  it("ventaja y desventaja se anulan (reglas 2024)", () => {
    expect(resolveRollMode("advantage", { advantage: [], disadvantage: ["Derribado"] })).toEqual({ mode: "normal", reasons: ["se anulan ventaja y desventaja"] });
    expect(resolveRollMode("normal", { advantage: ["Invisible"], disadvantage: ["Derribado"] }).mode).toBe("normal");
  });

  it("sin estados respeta el modo elegido", () => {
    expect(resolveRollMode("advantage", { advantage: [], disadvantage: [] })).toEqual({ mode: "advantage", reasons: [] });
  });
});
