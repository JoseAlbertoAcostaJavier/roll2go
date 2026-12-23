import { describe, expect, it } from "vitest";
import type { InventoryItem } from "@/lib/rules/dnd2024/sheet/sheet";
import {
  inventoryGroups, matchesItem, searchText, splitInventory, type ItemInfo,
} from "@/lib/rules/dnd2024/sheet/inventoryTable";

const line = (id: string, name: string, extra: Partial<InventoryItem> = {}): InventoryItem => ({
  id, ref: null, name, quantity: 1, equipped: false, notes: "", ...extra,
});
const base: ItemInfo = {
  weight: 0, equippable: false, improvable: false, nameEn: null, type: null, rarity: null, properties: [], value: 0, container: null,
};

const items = [
  line("dagger", "Daga"),
  line("potion", "Poción de curación"),
  line("pack", "Mochila"),
  line("rations", "Raciones", { quantity: 5, container: "pack" }),
  line("sword", "Espada larga", { equipped: true }),
];
const info: Record<string, ItemInfo> = {
  dagger: { ...base, weight: 1, equippable: true, nameEn: "Dagger", type: "M", properties: ["F", "L", "T"] },
  potion: { ...base, weight: 0.5, nameEn: "Potion of Healing", type: "P", rarity: "rare" },
  pack: { ...base, weight: 5, nameEn: "Backpack", type: "G", container: { weight: 30, text: "1 pie cúbico", weightless: false } },
  rations: { ...base, weight: 2, nameEn: "Rations", type: "G" },
  sword: { ...base, weight: 3, equippable: true, nameEn: "Longsword", type: "M" },
};

describe("searchText", () => {
  it("pasa a minúsculas y quita tildes", () => {
    expect(searchText("Poción ÁRBOL")).toBe("pocion arbol");
  });
});

describe("matchesItem", () => {
  it("busca varias palabras en distinto orden y acepta los mismos aliases que al añadir", () => {
    expect(matchesItem(items[1], info.potion, "curacion pocion" )).toBe(true);
    expect(matchesItem(items[4], info.sword, "larga espada")).toBe(true);
    const kit = line("kit", "Útiles de sanador", { ref: { book: "phb", key: "item:healer's kit|xphb" } });
    expect(matchesItem(kit, undefined, "sanador kit")).toBe(true);
    expect(matchesItem(kit, undefined, "kit de ladron")).toBe(false);
  });
  const dagger = items[0];
  it("q vacío casa con todo", () => {
    expect(matchesItem(dagger, undefined, "")).toBe(true);
  });
  it("busca en propiedades, tipo, rareza y nombre en inglés sin distinguir tildes ni mayúsculas", () => {
    expect(matchesItem(dagger, info.dagger, "arrojadiza")).toBe(true);
    expect(matchesItem(dagger, info.dagger, "ARROJADIZA")).toBe(true);
    expect(matchesItem(dagger, info.dagger, "Dagger")).toBe(true);
    expect(matchesItem(dagger, info.dagger, "cuerpo a cuerpo")).toBe(true);
    expect(matchesItem(items[1], info.potion, "pocion")).toBe(true);
    expect(matchesItem(items[1], info.potion, "raro")).toBe(true);
    expect(matchesItem(dagger, info.dagger, "zzz")).toBe(false);
  });
  it("sin datos del catálogo solo busca en el nombre", () => {
    expect(matchesItem(dagger, undefined, "daga")).toBe(true);
    expect(matchesItem(dagger, undefined, "dagger")).toBe(false);
  });
});

describe("splitInventory", () => {
  it("lo equipable va en Equipamiento y el resto en Otras posesiones", () => {
    const { equipment, other } = splitInventory([...items, line("cape", "Capa rara", { equipment: true })], info);
    expect(equipment.map((l) => l.id)).toEqual(["dagger", "sword", "cape"]);
    expect(other.map((l) => l.id)).toEqual(["potion", "pack", "rations"]);
  });
});

describe("inventoryGroups", () => {
  it("Equipo con lo suelto (contenedor incluido) y un grupo por contenedor", () => {
    const g = inventoryGroups(items, info);
    expect(g.map((x) => x.id)).toEqual(["equipo", "pack"]);
    expect(g[0]).toMatchObject({ title: "Equipo", container: null });
    expect(g[0].lines.map((l) => l.id)).toEqual(["dagger", "potion", "pack", "sword"]);
    expect(g[1].lines.map((l) => l.id)).toEqual(["rations"]);
    expect(g[1].container).toMatchObject({ weight: 10, over: false, capacity: { weight: 30 } });
  });
  it("un contenedor vacío también sale", () => {
    const g = inventoryGroups([items[2]], info);
    expect(g[1].lines).toEqual([]);
    expect(g[1].container?.weight).toBe(0);
  });
  it("over cuando el contenido pasa de la capacidad en peso", () => {
    const heavy = [...items.slice(0, 4), line("anvil", "Yunque", { container: "pack" })];
    expect(inventoryGroups(heavy, { ...info, anvil: { ...base, weight: 25 } })[1].container).toMatchObject({ weight: 35, over: true });
  });
  it("over es falso sin capacidad en peso", () => {
    const loose = { ...info, pack: { ...info.pack, container: { weight: null, text: "12 pies cúbicos", weightless: false } } };
    expect(inventoryGroups(items, loose)[1].container?.over).toBe(false);
  });
});
