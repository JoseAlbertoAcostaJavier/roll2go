import { describe, expect, it } from "vitest";
import { customOf } from "@/lib/rules/dnd2024/sheet/custom";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { B, build, CLASS, ref, warlock, warlockEntries, wizard, wizardEntries as entries } from "./sample";

describe("buildFoundryExport: identidad, competencias y rasgos", () => {
  it("identidad y versión del formato", () => {
    const x = build();
    expect(x).toMatchObject({ format: "roll2go-character", formatVersion: 1, system: { id: "dnd-2024" }, exportedAt: "2026-12-20T11:00:00.000Z" });
    expect(x.character.details.backstory).toBe("<p><strong>Hola</strong></p>");
  });
  it("características con trasfondo y competencias", () => {
    const x = build();
    expect(x.abilities).toEqual({ str: 8, dex: 14, con: 13, int: 17, wis: 13, cha: 10 });
    expect(x.proficiencies.saves).toEqual(["int", "wis"]);
    expect(x.proficiencies.skills).toEqual({ insight: 1, perception: 1, religion: 1 });
    expect(x.proficiencies.languages).toEqual([{ key: "language:common|xphb", bookId: null, name: "Común" }]);
    expect(x.darkvision).toBe(120);
  });
  it("idiomas escritos a mano, sin repetir los que ya conoce", () => {
    expect(build(wizard({ languages: "Común, Élfico; Orco" })).proficiencies.languages).toEqual([
      { key: "language:common|xphb", bookId: null, name: "Común" }, { key: null, bookId: null, name: "Élfico" }, { key: null, bookId: null, name: "Orco" },
    ]);
  });
  it("la especie lleva sus rasgos por separado, y cada libro sus reglas", () => {
    const species = build().entries.find((e) => e.kind === "species")!;
    expect(species.traits?.map((t) => t.name)).toEqual(["Darkvision", "Elven Lineage", "Fey Ancestry", "Keen Senses", "Trance"]);
    expect(species.traits?.at(-1)).toMatchObject({ nameEs: null, text: expect.stringContaining("Long Rest") });
    expect(build().entries.find((e) => e.kind === "background")).not.toHaveProperty("traits");
    expect(build().books).toMatchObject([{ key: "XPHB", rules: "2024" }]);
  });
  it("un libro propio lleva las reglas de su edición; sin ella, las de 2024", () => {
    const rules = (edition: "2014" | "2024" | null) => build(wizard(), entries, { key: "", license: "own", edition }).books[0];
    expect(rules("2014").rules).toBe("2014");
    expect(rules(null).rules).toBe("2024");
    expect(rules("2014")).not.toHaveProperty("edition");
  });
  it("clase con los PG de cada nivel", () => {
    expect(build().classes).toEqual([{ instanceId: CLASS, subclass: null, level: 2, hp: ["max", 4] }]);
  });
  it("rasgos con quien los da, y usos", () => {
    const f = build().entries.find((e) => e.key === "classFeature:arcane recovery|wizard|xphb|1")!;
    expect(f.from).toEqual({ instanceId: CLASS, level: 1 });
    expect(f.uses).toEqual([{ key: `${B}:classFeature:arcane recovery|wizard|xphb|1`, name: "Arcane recovery", max: 1, used: 0, short: "none" }]);
  });
  it("qué se puede preparar y equipar en Roll2Go, para no devolver lo que no admite", () => {
    const s = wizard();
    s.inventory.items.push({ id: "p", ref: null, name: "Piedra", quantity: 1, equipped: false, notes: "" }, { id: "c", ref: null, name: "Capa", quantity: 1, equipped: false, notes: "", equipment: true });
    const x = build(s);
    expect(x.spells.filter((sp) => sp.canPrepare).map((sp) => sp.prepared).sort()).toEqual(["prepared", "unprepared"]);
    expect(x.inventory.map((i) => [i.name, i.canEquip])).toEqual([["Piedra", false], ["Capa", true]]);
  });
  it("la mejora de un objeto viaja en su línea; sin ella no hay campo", () => {
    const s = wizard();
    const line = { ref: ref("item:greataxe|xphb"), quantity: 1, equipped: false, notes: "" };
    s.inventory.items.push({ ...line, id: "a", name: "Hacha +2", bonus: 2 }, { ...line, id: "b", name: "Hacha" });
    const [a, b] = build(s).inventory;
    expect(a).toMatchObject({ name: "Hacha +2", bonus: 2 });
    expect(b).not.toHaveProperty("bonus");
  });
  it("un objeto mejorado que ya no está en el catálogo se exporta con su nombre sin la mejora", () => {
    const s = wizard();
    s.inventory.items.push({ id: "a", ref: ref("item:perdida|xphb"), name: "Espada perdida +1", bonus: 1, quantity: 1, equipped: false, notes: "" });
    expect(build(s).inventory[0]).toMatchObject({ name: "Espada perdida +1", bonus: 1, entry: { name: "Espada perdida" } });
  });
  it("usos que solo dice el texto del rasgo", () => {
    const k = refKey(ref("classFeature:scholar|wizard|xphb|2"));
    const cat = new Map(entries).set(k, {
      ...entries.get(refKey(ref("background:acolyte|xphb")))!, ref: ref("classFeature:scholar|wizard|xphb|2"), name: "Scholar",
      description: "Once you use this feature, you can't use it again until you finish a Long Rest.", descriptionEs: "Una vez.",
    });
    expect(build(wizard(), cat).entries.find((e) => e.name === "Scholar")!.uses).toEqual([{ key: k, name: "Scholar", max: 1, used: 0, short: "none", formula: "1" }]);
  });
  it("el texto va en español si existe y, si no, en inglés", () => {
    const k = refKey(ref("background:acolyte|xphb"));
    const text = (extra: object) =>
      build(wizard(), new Map(entries).set(k, { ...entries.get(k)!, ...extra })).entries.find((e) => e.kind === "background")!.text;
    expect(text({ description: "English", descriptionEs: "Español" })).toBe("<p>Español</p>");
    expect(text({ description: "English", descriptionEs: "" })).toBe("<p>English</p>");
  });
  it("los identificadores no cambian entre exportaciones y no se repiten", () => {
    const ids = build().entries.map((e) => e.instanceId);
    expect(build().entries.map((e) => e.instanceId)).toEqual(ids);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("la misma dote dos veces en el nivel 1 lleva dos identificadores", () => {
    const feat = { ref: ref("feat:magic initiate; cleric|xphb"), name: "Iniciado" };
    const s = wizard();
    s.levels[0].choices.push({ type: "feat", source: "species", value: [feat] });
    const feats = build(s).entries.filter((e) => e.key === feat.ref.key).map((e) => e.instanceId);
    expect(feats).toEqual([`${refKey(feat.ref)}@feat:1`, `${refKey(feat.ref)}@feat:1#2`]);
  });
  it("un objeto que fija la Fuerza no cambia la característica, pero sí lo esperado", () => {
    const key = "item:gauntlets of ogre power|xdmg";
    const cat = new Map(entries).set(refKey(ref(key)), {
      ...entries.get(refKey(ref("item:greataxe|xphb")))!, ref: ref(key), name: "Gauntlets",
      data: { type: "", weight: 0, value: 0, attunement: true, bonuses: { setScores: { str: 19 } } },
    });
    const s = wizard();
    s.inventory.items.push({ id: "g", ref: ref(key), name: "Guanteletes", quantity: 1, equipped: true, attuned: true, notes: "" });
    const x = build(s, cat);
    expect(x.abilities.str).toBe(8);
    expect(x.expected.abilities.str).toBe(19);
  });
  it("un efecto encendido no se exporta", () => {
    const custom = { ...customOf(wizard()), effects: [{ id: "e", name: "Bendición", mod: 5, affects: ["ac" as const], active: true }] };
    expect(build(wizard({ custom })).expected.ac).toBe(12);
  });
  it("la opción elegida de un rasgo va con su clave y su texto", () => {
    const source = "classFeature:scholar|wizard|xphb|2";
    const option = ref("classFeature:sabio|wizard|xphb|2");
    const cat = new Map(entries).set(refKey(option), { ...entries.get(refKey(ref("background:acolyte|xphb")))!, ref: option, name: "Sage", descriptionEs: "Su regla" });
    const s = wizard();
    s.levels[1].choices.push(
      { type: "featureOption", source, value: { ref: option, name: "Sabio" } },
      { type: "featureOption", source, value: { ref: { book: "builtin", key: "option:aspect-of-the-wilds:owl" }, name: "Owl" } },
    );
    expect(build(s, cat).entries.find((e) => e.key === source)!.chosen).toMatchObject([
      { key: option.key, name: "Sage", entry: { text: "<p>Su regla</p>" } },
      { key: "option:aspect-of-the-wilds:owl", name: "Búho", entry: null },
    ]);
  });
  it("las invocaciones dicen qué clase las da, y la dote de origen, su trasfondo", () => {
    const s = warlock();
    const step = ref("optionalFeature:ascendant step|xphb");
    s.levels[0].choices.push({
      type: "optionalFeature", source: "progression:eldritch invocations|warlock|xphb", value: [{ ref: step, name: "Paso ascendente" }],
    });
    const list = build(s, warlockEntries).entries;
    expect(list.find((e) => e.key === step.key)!.from).toEqual({ instanceId: `${B}:class:warlock|xphb@class`, level: 1 });
    expect(list.find((e) => e.kind === "feat")!.from).toEqual({ instanceId: `${B}:background:acolyte|xphb@background`, level: 1 });
  });
  it("una dote elegida al subir no viene del trasfondo", () => {
    const s = wizard();
    s.levels[1].choices.push({ type: "asi", source: "x", value: { feat: { ref: ref("feat:fey-touched|xphb"), name: "Feérico" } } });
    expect(build(s).entries.find((e) => e.key === "feat:fey-touched|xphb")!.from).toEqual({ instanceId: null, level: 2 });
  });
  it("maestrías e idiomas elegidos llevan su libro", () => {
    const x = build(wizard({ weaponMasteries: [ref("item:greataxe|xphb")], languageChoices: [ref("language:elvish|xphb")] }));
    expect(x.proficiencies.masteries).toEqual([{ key: "item:greataxe|xphb", bookId: B }]);
    expect(x.proficiencies.languages[1]).toEqual({ key: "language:elvish|xphb", bookId: B, name: "elvish" });
  });
  it("una entrada borrada del catálogo conserva su nombre", () => {
    const cat = new Map(entries);
    cat.delete(refKey(ref("species:elf|xphb")));
    const e = build(wizard(), cat).entries.find((x) => x.kind === "species")!;
    expect(e).toMatchObject({ name: "Elfo", data: null });
    expect(e.text).toBeUndefined();
  });
});
