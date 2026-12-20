import { describe, expect, it } from "vitest";
import { activeEffects, effectRows, effectsAfterRest, withMageArmor } from "@/lib/rules/dnd2024/derive/effects";

const barbarian = [{ name: "barbarian", level: 1 }];
const bless = { id: "x", name: "Aura", mod: 2, affects: ["saves" as const], active: true };

describe("activeEffects", () => {
  it("suma los encendidos, propios y del catálogo", () => {
    const e = activeEffects({ effects: [bless, { ...bless, id: "y", active: false }], activeEffects: ["shield", "rage"] }, barbarian);
    expect(e.total("ac")).toBe(5);
    expect(e.total("saves")).toBe(2);
    expect(e.defenses[0].defenses.resist).toContain("slashing");
  });
  it("la Furia no cuenta sin niveles de bárbaro", () => {
    expect(activeEffects({ activeEffects: ["rage"] }, []).has("rage")).toBe(false);
  });
});

describe("withMageArmor", () => {
  it("solo se aplica si mejora la CA y conserva el escudo", () => {
    const total = (p: { value: number }[]) => p.reduce((t, x) => t + x.value, 0);
    expect(total(withMageArmor([{ label: "Base", value: 10 }, { label: "Destreza", value: 2 }, { label: "Escudo", value: 2 }], 2))).toBe(17);
    expect(total(withMageArmor([{ label: "Base", value: 16 }], 2))).toBe(16);
  });
});

describe("effectsAfterRest", () => {
  it("el descanso corto solo deja lo que dura horas; el largo, nada", () => {
    expect(effectsAfterRest(["rage", "mage-armor"], false)).toEqual(["mage-armor"]);
    expect(effectsAfterRest(["rage", "mage-armor"], true)).toEqual([]);
  });
});

describe("effectRows", () => {
  it("ofrece lo de sus clases y conjuros, lo propio y lo que siempre está", () => {
    const rows = effectRows({
      custom: { effects: [bless], activeEffects: ["rage"] }, classes: barbarian, spells: [{ book: "b", key: "spell:shield|xphb" }],
      rageDamage: 2, speedParts: [], items: [],
      acParts: [{ label: "Defensa sin armadura", value: 10 }, { label: "Destreza", value: 1 }, { label: "Constitución", value: 3 }],
    });
    expect(rows.map((r) => [r.name, r.mod, r.active, r.kind])).toEqual([
      ["Furia", "+2", true, "toggle"], ["Escudo", "+5", false, "toggle"], ["Aura", "+2", true, "custom"], ["Defensa sin armadura", "+3", true, "passive"],
    ]);
  });
});
