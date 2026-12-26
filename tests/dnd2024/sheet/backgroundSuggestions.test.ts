import { describe, expect, it } from "vitest";
import { rollSuggestion, suggestionsFor, withSuggestion } from "@/lib/rules/dnd2024/sheet/backgroundSuggestions";
import { SHEET_TEXT_LIMITS } from "@/lib/rules/dnd2024/sheet/textFields";
import type { BackgroundData } from "@/lib/rules/types";

const data: BackgroundData = {
  abilities: ["int", "wis", "cha"], feat: null, skills: [], tools: [], equipment: { A: [{ value: 0 }] },
  suggestions: { ideals: ["Uno", "Dos"], bonds: [], specialty: { name: "Tipo de acólito", text: "Tira 1d2.", options: ["Monje", "Oráculo"] } },
};

describe("sugerencias del trasfondo", () => {
  it("las de cada campo, con su título; null si no hay", () => {
    expect(suggestionsFor(data, "ideals")).toEqual({ title: "Ideales", hint: "", options: ["Uno", "Dos"] });
    expect(suggestionsFor(data, "specialty")).toEqual({ title: "Tipo de acólito", hint: "Tira 1d2.", options: ["Monje", "Oráculo"] });
    for (const field of ["bonds", "flaws", "personality", "eyes"] as const) expect(suggestionsFor(data, field)).toBeNull();
    expect(suggestionsFor(undefined, "ideals")).toBeNull();
    expect(suggestionsFor({ ...data, suggestions: undefined }, "specialty")).toBeNull();
    expect(SHEET_TEXT_LIMITS.specialty).toBe(300);
  });

  it("tirar da una de ellas", () => {
    const options = ["a", "b", "c", "d"];
    expect([rollSuggestion(options, () => 0.99), rollSuggestion(options, () => 0)]).toEqual([3, 0]);
  });

  it("se añade a lo escrito sin repetirse ni pasarse del límite", () => {
    expect(withSuggestion("", "Uno", 2000)).toBe("Uno");
    expect(withSuggestion("Ya", "Uno", 2000)).toBe("Ya\nUno");
    expect(withSuggestion("Ya\nUno", "Uno", 2000)).toBe("Ya\nUno");
    expect(withSuggestion("Ya", "Uno", 4)).toHaveLength(4);
  });
});
