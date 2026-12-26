import { describe, expect, it } from "vitest";
import { weaponAttack } from "@/lib/rules/dnd2024/derive/attacks";
import { itemForm, type ItemFields } from "@/lib/rules/entries/itemForm";
import type { ItemData } from "@/lib/rules/types";

const ctx = { edition: "2024" } as const;
const blank = itemForm.fields(null, ctx);
const weapon = { category: "martial", damage: "1d8", damageType: "S", properties: ["V"], mastery: "sap", normal: null, long: null };
const armor = { ac: 2, dex: "full", stealth: false };
const make = (f: Partial<ItemFields>, prev: ItemData | null = null) => itemForm.data({ ...(prev ? itemForm.fields(prev, ctx) : blank), ...f }, prev, ctx);
const ok = (f: Partial<ItemFields>, prev: ItemData | null = null) => {
  const r = make(f, prev);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.data;
};
const errorsOf = (f: Partial<ItemFields>, prev: ItemData | null = null) => {
  const r = make(f, prev);
  return r.ok ? [] : Object.keys(r.errors);
};
const sword: Partial<ItemFields> = { shape: "weapon", type: "M", price: { amount: "15", coin: "po" }, weight: "3", weapon };

describe("equipo escrito a mano", () => {
  it("una espada larga", () => {
    const d = ok(sword);
    expect(d).toEqual({ type: "M", weight: 3, value: 1500, weapon: { damage: "1d8", damageType: "S", properties: ["V"], mastery: "sap", category: "martial" } });
    const mods = { str: 3, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };
    expect(weaponAttack({ ...d, name: "Espada" }, mods, 2, true, true)).toMatchObject({ bonus: 5, damage: "1d8+3", twoHandedDamage: "1d10+3", mastery: "Debilitar" });
  });

  it("un escudo +1", () => {
    expect(ok({ shape: "armor", type: "S", armor, bonuses: { ...blank.bonuses, ac: 1 }, rarity: "uncommon" }))
      .toEqual({ type: "S", weight: 0, value: 0, armor: { ac: 2, dexCap: null, stealthDisadvantage: false, category: "shield" }, bonuses: { ac: 1 }, rarity: "uncommon" });
  });

  it("la armadura intermedia limita la Destreza y la pesada no la suma", () => {
    expect(ok({ shape: "armor", type: "MA", armor: { ac: 14, dex: "max2", stealth: true } }).armor).toEqual({ ac: 14, dexCap: 2, stealthDisadvantage: true, category: "medium" });
    expect(ok({ shape: "armor", type: "HA", armor: { ac: 18, dex: "none", stealth: true } }).armor).toMatchObject({ dexCap: 0, category: "heavy" });
  });

  it("un arma que también protege lleva los dos bloques", () => {
    const d = ok({ ...sword, protects: { ac: 1 } });
    expect(d).toMatchObject({ type: "M", weapon: { damage: "1d8" }, armor: { ac: 1, dexCap: null, stealthDisadvantage: false, category: "shield" } });
    expect(itemForm.fields(d, ctx)).toMatchObject({ protects: { ac: 1 }, armor: null });
    expect(ok({ protects: { ac: 2 } }, d).armor?.ac).toBe(2);
    expect(ok({ protects: null }, d).armor).toBeUndefined();
    expect(errorsOf({ ...sword, protects: { ac: NaN } })).toEqual(["protects.ac"]);
  });

  it("pasar por la pestaña de armadura no convierte un arma en escudo", () => {
    expect(ok({ ...sword, armor }).armor).toBeUndefined();
    const plate = ok({ shape: "armor", type: "HA", armor: { ac: 18, dex: "none", stealth: true } });
    expect(ok({ ...sword }, plate).armor).toBeUndefined();
    expect(ok({ ...sword, protects: { ac: 2 } }, plate).armor).toEqual({ ac: 2, dexCap: null, stealthDisadvantage: false, category: "shield" });
  });

  it("el daño de un arma es solo su dado: la ficha le suma el resto", () => {
    expect(ok({ ...sword, weapon: { ...weapon, damage: "2d6" } }).weapon?.damage).toBe("2d6");
    expect(ok({ ...sword, weapon: { ...weapon, damage: "1" } }).weapon?.damage).toBe("1");
    for (const damage of ["1d8+1", "1d8 + 1d6"]) expect(errorsOf({ ...sword, weapon: { ...weapon, damage } }), damage).toEqual(["weapon.damage"]);
  });

  it("lo escrito en otra pestaña no se guarda", () => {
    const d = ok({ shape: "gear", type: "G", weapon, armor });
    expect([d.weapon, d.armor]).toEqual([undefined, undefined]);
  });

  it("precio en cualquier moneda y con coma, y peso con coma", () => {
    const value = (amount: string, coin: ItemFields["price"]["coin"]) => ok({ price: { amount, coin } }).value;
    expect([value("2", "pp"), value("0,5", "po"), value("1", "ppt"), value("3", "pe"), value("", "po")]).toEqual([20, 50, 1000, 150, 0]);
    const price = (v: number) => itemForm.fields({ type: "G", weight: 0, value: v }, ctx).price;
    expect([price(1500), price(20), price(1000), price(7), price(0)]).toEqual([
      { amount: "15", coin: "po" }, { amount: "2", coin: "pp" }, { amount: "10", coin: "po" }, { amount: "7", coin: "pc" }, { amount: "", coin: "po" },
    ]);
    expect(ok({ weight: "0,25" }).weight).toBe(0.25);
    expect(itemForm.fields({ type: "G", weight: 0.25, value: 0 }, ctx).weight).toBe("0,25");
  });

  it("alcance de un arma arrojadiza", () => {
    expect(ok({ ...sword, weapon: { ...weapon, properties: ["T"], normal: 20, long: 60 } }).weapon?.range).toBe("20/60");
    expect(ok({ ...sword, weapon: { ...weapon, properties: ["T"], normal: 20, long: null } }).weapon?.range).toBe("20");
    // Sin ser arrojadiza ni a distancia, no lleva
    expect(ok({ ...sword, weapon: { ...weapon, normal: 20, long: 60 } }).weapon?.range).toBeUndefined();
  });

  it("un objeto con efectos y sin rareza es mágico común", () => {
    const d = ok({ setScores: { ...blank.setScores, str: 19 }, walk: 40, defenses: { ...blank.defenses, resist: ["fire"] }, attunement: true });
    expect(d).toMatchObject({ rarity: "common", attunement: true, bonuses: { setScores: { str: 19 }, walk: 40 }, defenses: { resist: ["fire"] } });
    expect(ok({}).rarity).toBeUndefined();
    // Un número borrado es que no hay bonificador
    expect(ok({ bonuses: { ...blank.bonuses, ac: NaN } }).bonuses).toBeUndefined();
  });

  it("errores en su campo", () => {
    expect(errorsOf({ ...sword, weapon: { ...weapon, damage: "", damageType: "", properties: [], mastery: "" } })).toEqual(["weapon.damage"]);
    expect(errorsOf({ ...sword, weapon: { ...weapon, properties: ["T"], normal: 60, long: 20 } })).toEqual(["weapon.long"]);
    expect(errorsOf({ ...sword, type: "R", weapon })).toEqual(["weapon.normal"]);
    expect(errorsOf({ ...sword, weapon: { ...weapon, damageType: "" } })).toEqual(["weapon.damageType"]);
    expect(errorsOf({ ...sword, weapon: null })).toContain("weapon.damage");
    expect(errorsOf({ shape: "armor", type: "LA", armor: null })).toContain("armor.ac");
    expect(errorsOf({ bonuses: { ...blank.bonuses, ac: 11 } })).toEqual(["bonuses.ac"]);
    expect(errorsOf({ setScores: { ...blank.setScores, str: 31 } })).toEqual(["setScores.str"]);
    expect(errorsOf({ weight: "-1" })).toEqual(["weight"]);
    expect(errorsOf({ price: { amount: "mucho", coin: "po" } })).toEqual(["price.amount"]);
    expect(errorsOf({ price: { amount: "0,5", coin: "pc" } })).toEqual(["price.amount"]);
    expect(errorsOf({ shape: "gear", type: "M" })).toEqual(["type"]);
  });

  it("cambiar una cosa de un objeto importado conserva lo que no se enseña", () => {
    const ring: ItemData = {
      type: "RG", weight: 0, value: 0, rarity: "unknown (magic)", defenses: { resist: [{ choose: { from: ["cold", "fire"], count: 1 } }, "raro"] },
      contents: [{ ref: { book: "b", key: "item:x|1" }, quantity: 2 }],
    };
    expect(ok({ weight: "1" }, ring)).toEqual({ ...ring, weight: 1 });
    const fields = itemForm.fields(ring, ctx);
    expect(ok({ defenses: { ...fields.defenses, resist: ["raro", "acid"] } }, ring).defenses).toEqual({ resist: [{ choose: { from: ["cold", "fire"], count: 1 } }, "raro", "acid"] });
    const odd: ItemData = { type: "SCF", weight: 4, value: 0, weapon: { damage: "1d6", damageType: "", properties: ["Vst"], category: "", mastery: "nueva" } };
    expect(ok({ weapon: { ...itemForm.fields(odd, ctx).weapon!, damage: "1d8" } }, odd)).toEqual({ ...odd, weapon: { ...odd.weapon, damage: "1d8" } });
  });
});
