import { describe, expect, it } from "vitest";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { customOf } from "@/lib/rules/dnd2024/sheet/custom";
import { B, build, CLASS, ref, wizard, wizardEntries } from "./sample";

describe("buildFoundryExport: inventario, estado y valores esperados", () => {
  it("inventario: id de línea, estado y objetos personalizados", () => {
    const s = wizard();
    s.inventory = {
      items: [
        { id: "a", ref: ref("item:greataxe|xphb"), name: "Gran hacha", quantity: 1, equipped: true, notes: "" },
        { id: "b", ref: null, name: "Llave", quantity: 2, equipped: false, notes: "De la torre", container: "c", weight: 0.5, equipment: true },
      ],
      coins: { cp: 1, sp: 2, ep: 0, gp: 30, pp: 0 }, other: "Un barco",
    };
    const x = build(s);
    expect(x.inventory[0]).toMatchObject({
      instanceId: "a", name: "Gran hacha", equipped: true, attuned: false, container: null, entry: { key: "item:greataxe|xphb" },
    });
    expect(x.inventory[1]).toEqual({
      instanceId: "b", entry: null, name: "Llave", quantity: 2, equipped: false, attuned: false, container: "c",
      notes: "De la torre", weight: 0.5, equippable: true, canEquip: true,
    });
    expect(x.coins.gp).toBe(30);
    expect(x.otherPossessions).toBe("Un barco");
  });
  it("cargas de un objeto: las que declara su texto y las gastadas", () => {
    const k = refKey(ref("item:greataxe|xphb"));
    const cat = new Map(wizardEntries).set(k, { ...wizardEntries.get(k)!, descriptionEs: "Esta varita tiene 7 cargas." });
    const s = wizard();
    s.inventory.items.push({ id: "w", ref: ref("item:greataxe|xphb"), name: "Varita", quantity: 1, equipped: false, notes: "", used: 3 });
    expect(build(s, cat).inventory[0].uses).toEqual({ max: 7, used: 3, kind: "charges" });
    expect(build(s).inventory[0].uses).toBeUndefined();
  });
  it("estado de juego", () => {
    const s = wizard({
      hitDiceUsed: { [`${B}:class:wizard|xphb`]: 1 }, exhaustion: 2, heroicInspiration: true, conditions: ["poisoned"], xp: 300,
    });
    expect(build(s).state).toEqual({
      xp: 300, hp: { current: 5, temp: 0 }, slotsUsed: { "1": 2 }, hitDiceUsed: { [CLASS]: 1 },
      exhaustion: 2, inspiration: true, conditions: ["poisoned"], activeEffects: [],
    });
  });
  it("valores esperados", () => {
    const { expected } = build();
    expect(expected).toMatchObject({
      level: 2, hpMax: 12, ac: 12, initiative: 2, speed: 30, spellDc: { [CLASS]: 13 }, slots: { levels: { "1": 3 }, pact: null },
    });
    expect(expected.saves).toEqual({ str: -1, dex: 2, con: 1, int: 5, wis: 3, cha: 0 });
    expect(expected.skills).toMatchObject({ perception: 3, arcana: 3, athletics: -1 });
  });
  it("lo añadido a mano sale con su id y su texto seguro", () => {
    const items = [
      { id: "x", kind: "feature" as const, section: "otros" as const, name: "Don", source: "DM", description: "<b>a</b>" },
      { id: "y", kind: "attack" as const, name: "Mordisco", range: "5 pies", hit: "+4", damage: "1d6", notes: "" },
    ];
    expect(build(wizard({ custom: { ...customOf(wizard()), items } })).custom).toEqual([
      { instanceId: "x", kind: "feature", section: "otros", name: "Don", source: "DM", text: "<p>&lt;b&gt;a&lt;/b&gt;</p>" },
      { instanceId: "y", kind: "attack", name: "Mordisco", range: "5 pies", hit: "+4", damage: "1d6", notes: "" },
    ]);
  });
  it("los efectos y estados creados por el jugador viajan, sin sumarse a nada", () => {
    const custom = {
      ...customOf(wizard()), activeEffects: ["mage-armor"],
      effects: [{ id: "e", name: "Bendición", mod: 5, affects: ["ac" as const], active: true }],
      conditions: [{ id: "c", name: "Marcado", description: "Por el lich", active: false }],
    };
    const x = build(wizard({ custom }));
    expect(x.customEffects).toEqual([{ instanceId: "e", name: "Bendición", mod: 5, affects: ["ac"], active: true }]);
    expect(x.customConditions).toEqual([{ instanceId: "c", name: "Marcado", description: "Por el lich", active: false }]);
    expect(x.state.activeEffects).toEqual(["mage-armor"]);
    expect(x.expected.ac).toBe(12);
  });
  it("se puede guardar como JSON sin perder nada", () => {
    const x = build();
    expect(JSON.parse(JSON.stringify(x))).toStrictEqual(x);
  });
  it("solo salen los libros que se usan", () => {
    expect(build().books.map((b) => b.id)).toEqual([B]);
  });
});
