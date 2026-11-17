import { describe, expect, test } from "vitest";
import { initialSpellTab, inSpellTab, spellTabs } from "@/lib/rules/dnd2024/spells/spellTabs";

describe("spellTabs", () => {
  test("trucos y conjuros de nivel 1 en vistas separadas, con su contador", () => {
    const tabs = spellTabs({ levels: [0, 1], counts: { cantrips: 3, spells: 6 }, picked: { cantrips: 1, spells: 0 }, maxLevel: 1 });
    expect(tabs).toEqual([
      { id: "cantrips", label: "Trucos", short: "Trucos", picked: 1, count: 3, done: false },
      { id: "spells", label: "Conjuros de nivel 1", short: "Conjuros", picked: 0, count: 6, done: false },
    ]);
  });

  test("al subir de nivel, el rango de niveles va en la etiqueta", () => {
    const tabs = spellTabs({ levels: [0, 1, 2, 3], counts: { cantrips: 0, spells: 1 }, picked: { cantrips: 0, spells: 0 }, maxLevel: 3 });
    expect(tabs.map((t) => t.label)).toEqual(["Trucos", "Conjuros de nivel 1–3"]);
    // Los trucos están en la lista aunque no se elija ninguno: la vista queda sin contador
    expect(tabs[0]).toMatchObject({ count: 0, done: true });
  });

  test("con un solo tipo en la lista no hay pestañas que elegir", () => {
    const tabs = spellTabs({ levels: [0], counts: { cantrips: 2, spells: 0 }, picked: { cantrips: 0, spells: 0 }, maxLevel: 1 });
    expect(tabs.map((t) => t.id)).toEqual(["cantrips"]);
  });

  test("empieza en la primera vista a la que le falta algo", () => {
    const tabs = spellTabs({ levels: [0, 1], counts: { cantrips: 3, spells: 6 }, picked: { cantrips: 3, spells: 2 }, maxLevel: 1 });
    expect(initialSpellTab(tabs)).toBe("spells");
    const done = spellTabs({ levels: [0, 1], counts: { cantrips: 3, spells: 6 }, picked: { cantrips: 3, spells: 6 }, maxLevel: 1 });
    expect(initialSpellTab(done)).toBe("cantrips");
    expect(initialSpellTab([])).toBeNull();
  });

  test("cada conjuro va en su vista", () => {
    expect(inSpellTab(0, "cantrips")).toBe(true);
    expect(inSpellTab(1, "cantrips")).toBe(false);
    expect(inSpellTab(3, "spells")).toBe(true);
    expect(inSpellTab(0, "spells")).toBe(false);
    expect(inSpellTab(0, null)).toBe(true);
  });
});
