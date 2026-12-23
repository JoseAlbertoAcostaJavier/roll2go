import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { weaponProficient } from "@/lib/rules/dnd2024/derive/attacks";
import { canImprove, improvedName, isItemBonus, withBonus } from "@/lib/rules/dnd2024/sheet/itemBonus";
import { MAX_ITEM_NAME } from "@/lib/rules/dnd2024/sheet/limits";
import type { Dnd2024Sheet, InventoryItem, ItemBonus } from "@/lib/rules/dnd2024/sheet/sheet";
import { upgradeSheet } from "@/lib/rules/dnd2024/sheet/upgrade";
import type { ItemData } from "@/lib/rules/types";
import { buildCatalog, ref } from "../fixtureCatalog";

const item = (extra: Partial<ItemData>): ItemData => ({ type: "G", weight: 0, value: 0, ...extra });
const sword = item({ type: "M", weapon: { damage: "1d8", damageType: "S", properties: ["V"], category: "martial" } });
const net = item({ type: "R", weapon: { damage: "", damageType: "", properties: [], category: "martial" } });
const mail = item({ type: "HA", armor: { ac: 16, dexCap: 0, stealthDisadvantage: true, category: "heavy" } });
const shield = item({ type: "S", armor: { ac: 2, dexCap: null, stealthDisadvantage: false, category: "shield" } });
const arrows = item({ type: "A" });

describe("qué se puede mejorar", () => {
  it("armas, armaduras, escudos y munición que no son mágicos", () => {
    expect([sword, net, mail, shield, arrows, item({ type: "AF" })].map(canImprove)).toEqual(Array(6).fill(true));
    expect([{ ...sword, rarity: "rare" }, item({ type: "P" }), item({}), undefined].map(canImprove)).toEqual(Array(4).fill(false));
  });
  it("de +1 a +3", () => {
    expect([1, 2, 3].every(isItemBonus)).toBe(true);
    expect([0, 4, -1, 1.5, "1", null, undefined].some(isItemBonus)).toBe(false);
  });
});

describe("datos con la mejora", () => {
  it("arma: ataque y daño; sin daño, solo ataque", () => {
    expect(withBonus(sword, 1)).toEqual({ ...sword, rarity: "uncommon", bonuses: { attack: 1, damage: 1 } });
    expect(withBonus(net, 2)).toEqual({ ...net, rarity: "rare", bonuses: { attack: 2 } });
  });
  it("armadura y escudo: CA; la armadura es un grado más rara", () => {
    expect(withBonus(mail, 3)).toEqual({ ...mail, rarity: "legendary", bonuses: { ac: 3 } });
    expect(withBonus(mail, 1).rarity).toBe("rare");
    expect(withBonus(shield, 3)).toEqual({ ...shield, rarity: "very rare", bonuses: { ac: 3 } });
  });
  it("munición: solo la rareza, para que no pase a «Equipamiento»", () => {
    expect(withBonus(arrows, 2)).toEqual({ ...arrows, rarity: "rare" });
  });
  it("sin mejora, o en lo que no la admite, los mismos datos", () => {
    const magic = item({ type: "RG", rarity: "rare" });
    expect(withBonus(magic, 1)).toBe(magic);
    expect(withBonus(sword, undefined)).toBe(sword);
    expect(sword).not.toHaveProperty("bonuses");
  });
});

describe("nombre", () => {
  it("pone, cambia y quita el final", () => {
    expect(improvedName("Espada larga", undefined, 1)).toBe("Espada larga +1");
    expect(improvedName("Espada larga +1", 1, 3)).toBe("Espada larga +3");
    expect(improvedName("Espada larga +3", 3, undefined)).toBe("Espada larga");
  });
  it("lo que escribió el jugador no se toca", () => {
    expect(improvedName("Espada +1", undefined, undefined)).toBe("Espada +1");
  });
  it("si no cabe, se recorta el nombre y no la mejora", () => {
    const name = improvedName("x".repeat(MAX_ITEM_NAME), undefined, 2);
    expect(name).toHaveLength(MAX_ITEM_NAME);
    expect(name.endsWith("x +2")).toBe(true);
  });
});

describe("competencia", () => {
  it("quien es competente con un arma por su nombre lo es con la mejorada", () => {
    expect(weaponProficient(sword, ["Espada larga +1", "longsword"], ["Espada larga"])).toBe(true);
    expect(weaponProficient(sword, ["Espada corta +1"], ["Espada larga"])).toBe(false);
  });
});

describe("en la ficha", () => {
  const catalog = buildCatalog();
  const base = {
    version: 1, species: { ref: ref("species:elf|xphb"), name: "Elfo" }, lineage: { ref: ref("lineage:drow|xphb"), name: "Drow" },
    background: { ref: ref("background:acolyte|xphb"), name: "Acólito", abilities: { wis: 2, int: 1 }, equipment: "A" },
    classes: [{ ref: ref("class:barbarian|xphb"), name: "Bárbaro", level: 1, subclass: null, skills: ["athletics", "intimidation"], equipment: "A" }],
    abilityMethod: "standard", baseAbilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 }, rolls: null,
    speciesChoices: { skills: ["perception"], size: null }, alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
    hp: { max: null, current: null, temp: 0 },
  } as Dnd2024Sheet;
  const line = (id: string, key: string, equipped: boolean, bonus?: ItemBonus): InventoryItem =>
    ({ id, ref: ref(key), name: id, quantity: 1, equipped, notes: "", ...(bonus ? { bonus } : {}) });
  const of = (...items: InventoryItem[]) => {
    let n = 0;
    const s = upgradeSheet(base, catalog, () => `id${++n}`);
    return derive({ ...s, inventory: { ...s.inventory, items } }, catalog);
  };

  it("cada arma suma lo suyo, equipada o no", () => {
    const d = of(line("normal", "item:greataxe|xphb", true), line("mejor", "item:greataxe|xphb", true, 1), line("guardada", "item:greataxe|xphb", false, 3));
    const [a, b] = ["normal", "mejor"].map((id) => d.attacks.find((x) => x.lineId === id)!);
    expect([a.bonus, a.damage, b.bonus, b.damage]).toEqual([4, "1d12+2", 5, "1d12+3"]);
    expect(d.weaponCards.guardada).toMatchObject({ bonus: 7, damage: "1d12+5" });
  });
  it("armadura y escudo suman a la CA solo equipados, cada uno en su línea del desglose", () => {
    const items = (on: boolean) => [line("malla", "item:chain mail|xphb", on, 2), line("escudo", "item:shield|xphb", on, 1)];
    const d = of(...items(true));
    expect(d.ac).toBe(16 + 2 + 2 + 1);
    expect(d.breakdowns.ac.parts).toEqual(expect.arrayContaining([{ label: "malla", value: 2 }, { label: "escudo", value: 1 }]));
    expect(of(...items(false)).ac).toBe(of().ac);
  });
  it("si su entrada ya no está en el catálogo, no falla", () => {
    expect(of(line("perdida", "item:nada|xphb", true, 1)).missing).toContain("perdida");
  });
});
