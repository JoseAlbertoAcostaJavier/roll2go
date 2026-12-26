import { describe, expect, it } from "vitest";
import { activeItemFilters, compareItemRows, filterItemRows, itemRowOf, itemRowTags, NO_ITEM_FILTERS, type ItemRow } from "@/lib/rules/catalog/itemRows";
import { canEquip, itemUses } from "@/lib/rules/dnd2024/sheet/itemUse";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ItemData } from "@/lib/rules/types";

const data = (d: Partial<ItemData>) => ({ type: "G", weight: 0, value: 0, ...d }) as ItemData;

describe("canEquip", () => {
  it("ropa, mochilas y anillos sí; útiles, pociones y gemas no", () => {
    expect(canEquip(data({}), "item:backpack|xphb")).toBe(true);
    expect(canEquip(data({}), "item:fine clothes|xphb")).toBe(true);
    expect(canEquip(data({ type: "RG" }), "item:ring of x|xdmg")).toBe(true);
    expect(canEquip(data({}), "item:healer's kit|xphb")).toBe(false);
    expect(canEquip(data({ type: "P" }), "item:potion of the ring|xdmg")).toBe(false);
    expect(canEquip(undefined, "item:backpack|xphb")).toBe(false);
  });
});

describe("canEquip con lo escrito a mano", () => {
  it("una capa escrita en español se puede equipar si se dice que se lleva puesta", () => {
    expect(canEquip(data({ wearable: true }), "item:capa-del-zorro|abc")).toBe(true);
    expect(canEquip(data({}), "item:capa-del-zorro|abc")).toBe(false);
  });
});

describe("itemUses", () => {
  const uses = (descriptionEs: string, description = "") => itemUses({ descriptionEs, description });
  it("lee usos y cargas del texto, en español o inglés", () => {
    expect(uses("Los útiles de sanador tienen diez usos.")).toEqual({ max: 10, kind: "uses" });
    expect(uses("", "This wand has 7 charges.")).toEqual({ max: 7, kind: "charges" });
    expect(uses("Una cuerda de 50 pies.")).toBeNull();
    expect(uses("Tiene varios usos.")).toBeNull();
  });
});

describe("filterItemRows", () => {
  const row = (key: string, nameEs: string, extra: Partial<ItemRow> = {}): ItemRow => ({
    ref: { book: "b", key }, name: key, nameEs, bookName: "PHB", is2024: true, kinds: ["gear"], subs: [], weight: 0, value: 0, rarity: null,
    attunement: false, charges: false, damageType: null, die: null, ...extra,
  });
  const rows = [row("a", "Cuerda"), row("b", "Varita", { charges: true, attunement: true }), row("c", "Cuerda de seda", { is2024: false })];
  const ids = (q: string, f: Partial<typeof NO_ITEM_FILTERS>, owned: string[] = []) =>
    filterItemRows(rows, q, { ...NO_ITEM_FILTERS, ...f }, new Set(owned)).map((r) => r.ref.key);
  it("combina búsqueda, edición, sintonización, cargas y lo que ya lleva", () => {
    expect(ids("", {})).toEqual(["a", "b", "c"]);
    expect(ids("cuerda", { is2024: true })).toEqual(["a"]);
    expect(ids("", { charges: true })).toEqual(["b"]);
    expect(ids("", { attunement: false })).toEqual(["a", "c"]);
    expect(ids("", { excludeOwned: true }, ["a"])).toEqual(["b", "c"]);
  });
});

describe("itemRowOf", () => {
  const of = (key: string, d: Partial<ItemData>) =>
    itemRowOf({ ref: { book: "b", key }, name: key, nameEs: null, bookName: "PHB", description: "", descriptionEs: "", data: data(d) } as unknown as CatalogEntry);
  const weapon = (category: string, properties: string[], damage: string, damageType: string) => ({ category, properties, damage, damageType });
  it("clasifica armas, armaduras, venenos, herramientas y objetos maravillosos", () => {
    const musket = of("item:musket|xphb", { type: "R", weapon: weapon("martial", ["A", "LD"], "1d12", "P") });
    expect(musket).toMatchObject({ kinds: ["weapon"], subs: ["martial", "ranged", "firearm"], damageType: "piercing", die: "d12" });
    expect(itemRowTags(musket)).toEqual(["Arma", "Marcial"]);
    expect(of("item:staff of fire|xdmg", { type: "M", rarity: "very rare", weapon: weapon("simple", ["V"], "1d6", "B") }))
      .toMatchObject({ kinds: ["weapon", "wand"], subs: ["simple", "melee", "staff"] });
    expect(of("item:plate|xphb", { type: "HA", armor: { ac: 18, dexCap: 0, stealthDisadvantage: true, category: "heavy" } })).toMatchObject({ kinds: ["armor"], subs: ["heavy"] });
    expect(of("item:wyvern poison|xdmg", {}).kinds).toEqual(["poison"]);
    expect(of("item:lute|xphb", { type: "INS" })).toMatchObject({ kinds: ["tool"], subs: ["instrument"] });
    expect(of("item:bag of beans|xdmg", { type: "OTH", rarity: "rare" }).kinds).toEqual(["wondrous"]);
  });
  it("filtra por tipo, subtipo, rareza y dado, y cuenta los filtros puestos", () => {
    const rows = [of("item:musket|xphb", { type: "R", weapon: weapon("martial", ["A"], "1d12", "P") }), of("item:ring|xdmg", { type: "RG", rarity: "rare" })];
    const keys = (f: Partial<typeof NO_ITEM_FILTERS>) => filterItemRows(rows, "", { ...NO_ITEM_FILTERS, ...f }, new Set()).map((r) => r.ref.key);
    expect(keys({ kind: "weapon", sub: "firearm", die: "d12" })).toEqual(["item:musket|xphb"]);
    expect(keys({ rarity: "none" })).toEqual(["item:musket|xphb"]);
    expect(keys({ rarity: "rare" })).toEqual(["item:ring|xdmg"]);
    expect(keys({ damageType: "fire" })).toEqual([]);
    expect(activeItemFilters(NO_ITEM_FILTERS)).toBe(0);
    expect(activeItemFilters({ ...NO_ITEM_FILTERS, excludeOwned: true, kind: "ring", is2024: false })).toBe(3);
  });
  it("«+1 Amulet» se ordena por la A", () => {
    expect(["Zurrón", "+1 Amulet", "Bolsa"].map((n) => of(n, {})).sort(compareItemRows).map((r) => r.name)).toEqual(["+1 Amulet", "Bolsa", "Zurrón"]);
  });
});
