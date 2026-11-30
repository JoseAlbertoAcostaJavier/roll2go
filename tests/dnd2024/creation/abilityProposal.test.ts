import { describe, expect, it } from "vitest";
import { abilityPriority, asksForAbilities, proposeAbilities, validProposal } from "@/lib/rules/dnd2024/creation/abilityProposal";
import { POINT_BUY_TOTAL, pointBuyCost } from "@/lib/rules/dnd2024/creation/abilities";

// Acción de la imagen 106: reparto de características propuesto en el creador (vista previa y confirmación en el chat)

const fighter = { name: "Guerrero", primaryAbility: ["str" as const], saves: ["str" as const, "con" as const] };
const wizard = { name: "Mago", primaryAbility: ["int" as const], saves: ["int" as const, "wis" as const] };

describe("proposeAbilities", () => {
  it("la principal y Constitución primero, con la matriz estándar", () => {
    const p = proposeAbilities(fighter, "standard")!;
    expect(p.base).toEqual({ str: 15, con: 14, dex: 13, wis: 12, int: 10, cha: 8 });
    expect(p.priority.slice(0, 2)).toEqual(["str", "con"]);
    expect(proposeAbilities(wizard, "standard")!.base).toMatchObject({ int: 15, con: 14, wis: 13 });
  });

  it("vale para la compra de puntos (27 exactos) y no para tiradas ni valores a mano", () => {
    const p = proposeAbilities(fighter, "pointBuy")!;
    expect(pointBuyCost(p.base)).toBe(POINT_BUY_TOTAL);
    expect(proposeAbilities(fighter, "roll")).toBeNull();
    expect(proposeAbilities(fighter, "manual")).toBeNull();
  });

  it("varias características principales: la primera, Constitución y la otra", () => {
    expect(abilityPriority(["str", "dex"], ["str", "con"]).slice(0, 3)).toEqual(["str", "con", "dex"]);
    expect(new Set(abilityPriority([], [])).size).toBe(6);
  });
});

describe("validProposal (lo que llega al navegador)", () => {
  it("acepta la propuesta y rechaza repartos que no son la matriz o se pasan de puntos", () => {
    expect(validProposal(proposeAbilities(fighter, "standard"))).toBe(true);
    expect(validProposal({ method: "standard", base: { str: 15, dex: 15, con: 13, int: 12, wis: 10, cha: 8 } })).toBe(false);
    expect(validProposal({ method: "pointBuy", base: { str: 15, dex: 15, con: 15, int: 15, wis: 8, cha: 8 } })).toBe(false);
    expect(validProposal({ method: "manual", base: {} })).toBe(false);
    expect(validProposal(null)).toBe(false);
  });
});

describe("asksForAbilities", () => {
  it("solo cuando se pide repartirlas", () => {
    expect(asksForAbilities("¿Cómo reparto mis características?")).toBe(true);
    expect(asksForAbilities("¿Cómo debería repartir mis características?")).toBe(true);
    expect(asksForAbilities("Distribuye mis puntuaciones")).toBe(true);
    expect(asksForAbilities("¿Qué es una característica?")).toBe(false);
    expect(asksForAbilities("¿Qué método de generación me recomiendas?")).toBe(false);
  });
});
