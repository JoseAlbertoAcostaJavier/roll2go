import { describe, expect, it } from "vitest";
import { memoryLibrary } from "@/foundry-module/src/match/library";
import { matchAll } from "@/foundry-module/src/match/match";
import type { ExportEntry, FoundryExport } from "@/lib/shared/foundryExport";
import { B, build } from "../dnd2024/export/sample";
import { doc, DOCS, library } from "./library";

const entry = (key: string, name: string, extra: Partial<ExportEntry> = {}): ExportEntry => ({
  instanceId: `${key}@x`, kind: key.split(":")[0] as ExportEntry["kind"], key, bookId: B, identifier: "", name, nameEs: null, srd: true, data: {}, ...extra,
});
const withEntries = (entries: ExportEntry[], extra: Partial<FoundryExport> = {}): FoundryExport => ({ ...build(), entries, spells: [], inventory: [], ...extra });
const idOf = async (data: FoundryExport, instanceId: string, lib = library) => (await matchAll(data, lib)).matches.get(instanceId)?.source._id;

const barbarian = entry("class:barbarian|xphb", "Barbarian"), fighter = entry("class:fighter|xphb", "Fighter"), monk = entry("class:monk|xphb", "Monk");
const feature = (cls: ExportEntry, name: string, level: number) => entry(`classFeature:${name.toLowerCase()}|${cls.name.toLowerCase()}|xphb|${level}`, name, { from: { instanceId: cls.instanceId, level } });

describe("matchAll", () => {
  it("un rasgo con el mismo nombre en dos clases sale de la suya", async () => {
    const list = [barbarian, fighter, monk, feature(barbarian, "Extra Attack", 5), feature(fighter, "Extra Attack", 5), feature(barbarian, "Unarmored Defense", 1), feature(monk, "Unarmored Defense", 1)];
    const { matches } = await matchAll(withEntries(list), library);
    expect(list.map((e) => matches.get(e.instanceId)?.source._id)).toEqual(["barbarian", "fighter", "monk", "brbExtra", "ftrExtra", "brbUnarmored", "mnkUnarmored"]);
  });
  it("solo al nivel en que lo da", async () => {
    const wrong = feature(fighter, "Extra Attack", 11);
    expect(await idOf(withEntries([fighter, wrong]), wrong.instanceId)).toBeUndefined();
  });
  it("subclase: la de su clase; sus rasgos, los que concede", async () => {
    const champion = entry("subclass:champion|fighter|xphb", "Champion", { from: { instanceId: fighter.instanceId, level: 3 } });
    const critical = entry("subclassFeature:improved critical|fighter|xphb|champion|xphb|3", "Improved Critical", { from: { instanceId: champion.instanceId, level: 3 } });
    const data = withEntries([fighter, champion, critical]);
    expect(await idOf(data, champion.instanceId)).toBe("champion");
    expect(await idOf(data, critical.instanceId)).toBe("chaCritical");
    const alien = entry("subclass:champion|monk|xphb", "Champion", { from: { instanceId: monk.instanceId, level: 3 } });
    expect(await idOf(withEntries([monk, alien]), alien.instanceId)).toBeUndefined();
  });
  it("sin subclase en el compendio, sus rasgos no se buscan por nombre suelto", async () => {
    const psi = entry("subclass:psi warrior|fighter|xphb", "Psi Warrior", { from: { instanceId: fighter.instanceId, level: 3 } });
    const rage = entry("subclassFeature:rage|fighter|xphb|psi warrior|xphb|3", "Rage", { from: { instanceId: psi.instanceId, level: 3 } });
    expect(await idOf(withEntries([fighter, psi, rage]), rage.instanceId)).toBeUndefined();
  });
  it("un libro propio nunca se empareja, aunque el nombre coincida", async () => {
    const data = withEntries([monk], { books: [{ id: B, key: "", name: "Mío", license: "own", attribution: "" }] });
    expect(await idOf(data, monk.instanceId)).toBeUndefined();
  });
  it("nombres que cambia el SRD", async () => {
    const x = build();
    const hand = { ...x.spells[0], key: "spell:bigby's hand|xphb", name: "Bigby’s Hand", instanceId: "hand" };
    const initiate = entry("feat:magic initiate; cleric|xphb", "Magic Initiate; Cleric"), black = entry("lineage:dragonborn (black)|xphb", "Dragonborn (Black)");
    const data = withEntries([initiate, black], { spells: [hand] });
    expect(await idOf(data, "hand")).toBe("arcaneHand");
    expect(await idOf(data, initiate.instanceId)).toBe("initiate");
    expect(await idOf(data, black.instanceId)).toBe("drgBlack");
  });
  it("las reglas de 2014 no valen", async () => {
    const ball = { ...build().spells[0], key: "spell:fireball|xphb", name: "Fireball", instanceId: "ball" };
    expect(await idOf(withEntries([], { spells: [ball] }), "ball")).toBeUndefined();
  });
  it("opción elegida de un rasgo", async () => {
    const order = entry("classFeature:divine order|cleric|xphb|1", "Divine Order", {
      from: { instanceId: "c", level: 1 }, chosen: [{ key: "classFeature:protector|cleric|xphb|1", name: "Protector", entry: null }],
    });
    expect(await idOf(withEntries([order]), `${order.instanceId}/classFeature:protector|cleric|xphb|1`)).toBe("clcProtector");
  });
  it("rasgos que concede la especie hasta el nivel del personaje", async () => {
    const level = (n: number) => ({ expected: { ...build().expected, level: n } });
    const names = async (species: ExportEntry, n: number) => (await matchAll(withEntries([species], level(n)), library)).granted.map((g) => g.doc.source.name);
    const goliath = entry("species:goliath|xphb", "Goliath");
    expect(await names(entry("species:dwarf|xphb", "Dwarf"), 1)).toEqual(["Dwarven Toughness", "Dwarven Resilience"]);
    expect(await names(goliath, 4)).toEqual(["Powerful Build"]);
    expect(await names(goliath, 5)).toEqual(["Powerful Build", "Large Form"]);
    const [g] = (await matchAll(withEntries([goliath], level(1)), library)).granted;
    expect(g.instanceId).toBe(`${goliath.instanceId}/golBuild`);
  });
  it("con dos compendios, gana el primero", async () => {
    const mine = doc("mundo.mios", "miHacha", "weapon", "Greataxe");
    const item = { instanceId: "h", entry: { ...entry("item:greataxe|xphb", "Greataxe") }, name: "Gran hacha", quantity: 1, equipped: true, attuned: false, container: null, notes: "" };
    const data = withEntries([], { inventory: [item] });
    expect(await idOf(data, "h", memoryLibrary([mine, ...DOCS]))).toBe("miHacha");
    expect(await idOf(data, "h", memoryLibrary([...DOCS, mine]))).toBe("greataxe");
  });
  it("el mago de prueba: clase, rasgo, especie, legado, trasfondo, dote y conjuro", async () => {
    const data = build();
    const { matches } = await matchAll(data, library);
    const found = [...data.entries, ...data.spells].filter((e) => matches.has(e.instanceId)).map((e) => e.name);
    expect(found.sort()).toEqual(["Acolyte", "Arcane recovery", "Drow", "Elf", "Magic Initiate; Cleric", "Wizard", "shield"].sort());
  });
});
