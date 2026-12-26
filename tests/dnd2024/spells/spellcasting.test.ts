import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { casterBlocks, otherSpells, spellRefs, spellSlots } from "@/lib/rules/dnd2024/derive/spells";
import type { Choice, Dnd2024SheetV2, LevelEntry, Named } from "@/lib/rules/dnd2024/sheet/sheet";
import { casterLevel, maxSpellLevel, spellbookSize, spellListOf } from "@/lib/rules/dnd2024/spells/spellcasting";
import type { ClassData, SubclassData } from "@/lib/rules/types";
import { B, buildCatalog, ref } from "../fixtureCatalog";

const entries = buildCatalog([
  "class-barbarian.json", "class-cleric.json", "class-wizard.json", "class-paladin.json", "class-sorcerer.json",
  "class-warlock.json", "class-fighter.json", "class-druid.json",
]);
const classData = (key: string) => entries.get(`${B}:${key}`)!.data as ClassData;

const CLASSES: Record<string, Named> = {
  barbarian: { ref: ref("class:barbarian|xphb"), name: "Bárbaro" },
  cleric: { ref: ref("class:cleric|xphb"), name: "Clérigo" },
  wizard: { ref: ref("class:wizard|xphb"), name: "Mago" },
  paladin: { ref: ref("class:paladin|xphb"), name: "Paladín" },
  sorcerer: { ref: ref("class:sorcerer|xphb"), name: "Hechicero" },
  warlock: { ref: ref("class:warlock|xphb"), name: "Brujo" },
  fighter: { ref: ref("class:fighter|xphb"), name: "Guerrero" },
  druid: { ref: ref("class:druid|xphb"), name: "Druida" },
};
const EK: Named = { ref: ref("subclass:eldritch knight|fighter|xphb"), name: "Caballero arcano" };
const spell = (name: string): Named => ({ ref: ref(`spell:${name}|xphb`), name });

/**
 * Hoja v2 con un nivel por elemento de `path` (identificador de clase); `choices[n]` son las elecciones del nivel
 * total `n` (1..).
 */
function sheetOf(path: string[], choices: Record<number, Choice[]> = {}, lineage: Named | null = null): Dnd2024SheetV2 {
  const count = new Map<string, number>();
  const levels: LevelEntry[] = path.map((id, i) => {
    count.set(id, (count.get(id) ?? 0) + 1);
    return {
      n: i + 1, class: CLASSES[id], classLevel: count.get(id)!, hp: { method: "average", value: 5 },
      choices: choices[i + 1] ?? [],
    };
  });
  return {
    version: 2,
    species: { ref: ref("species:elf|xphb"), name: "Elfo" },
    lineage,
    // Sin dote de trasfondo: el Acólito da Iniciado en la magia
    background: { ref: ref("background:none|xphb"), name: "Ninguno", abilities: {}, equipment: "A" },
    abilityMethod: "standard",
    baseAbilities: { str: 10, dex: 10, con: 10, int: 16, wis: 14, cha: 12 },
    rolls: null,
    speciesChoices: { skills: [], size: null },
    alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
    hp: { max: null, current: null, temp: 0 },
    levels,
    classesSummary: [],
    inventory: { items: [], coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }, other: "" },
    prepared: {},
    spellbookExtra: [],
    slotsUsed: {},
    weaponMasteries: [],
    hitDiceUsed: {},
  };
}
const times = (id: string, n: number) => Array<string>(n).fill(id);

describe("reglas de lanzamiento", () => {
  it("nivel de lanzador: completos + ½ hacia arriba + ⅓ hacia abajo", () => {
    expect(casterLevel([{ progression: "full", level: 2 }, { progression: "half", level: 3 }])).toBe(4);
    expect(casterLevel([{ progression: "third", level: 5 }, { progression: "full", level: 1 }])).toBe(2);
    expect(casterLevel([{ progression: "pact", level: 5 }])).toBe(0);
  });
  it("nivel máximo de conjuro de una clase sola", () => {
    expect(maxSpellLevel("full", 1)).toBe(1);
    expect(maxSpellLevel("full", 5)).toBe(3);
    expect(maxSpellLevel("half", 5)).toBe(2);
    expect(maxSpellLevel("third", 2)).toBe(0);
    expect(maxSpellLevel("third", 7)).toBe(2);
    expect(maxSpellLevel("pact", 5)).toBe(3);
  });
  it("libro del Mago: 6 a nivel 1 y 2 más por nivel", () => {
    const p = classData("class:wizard|xphb").progressions;
    expect(spellbookSize(p, 1)).toBe(6);
    expect(spellbookSize(p, 3)).toBe(10);
  });
});

describe("bloques de lanzador", () => {
  const blocks = (s: Dnd2024SheetV2) => derive(s, entries).spells.blocks;

  it("Clérigo 1: trucos y preparados de su progresión, modo list, CD y ataque", () => {
    const p = classData("class:cleric|xphb").progressions;
    const [b] = blocks(sheetOf(["cleric"]));
    expect(b).toMatchObject({
      class: CLASSES.cleric.ref, name: "Clérigo", ability: "wis", mode: "list",
      cantripLimit: p.cantrips![0], preparedLimit: p.prepared![0], maxSpellLevel: 1,
      // 8 + 2 (competencia) + 2 (SAB 14)
      dc: 12, attack: 4,
    });
    expect(b.cantripLimit).toBe(3);
    expect(b.preparedLimit).toBe(4);
  });
  it("Clérigo 1 Taumaturgo: un truco más en el límite", () => {
    const thaumaturge: Choice = {
      type: "featureOption", source: "classFeature:divine order|cleric|xphb|1",
      value: { ref: ref("classFeature:thaumaturge|cleric|xphb|1"), name: "Taumaturgo" },
    };
    expect(blocks(sheetOf(["cleric"], { 1: [thaumaturge] }))[0].cantripLimit).toBe(4);
    expect(blocks(sheetOf(["cleric", "cleric"], { 1: [thaumaturge] }))[0].cantripLimit).toBe(4);
  });
  it("Mago 1: modo libro; el libro son las entradas del nivel y las copiadas", () => {
    const p = classData("class:wizard|xphb").progressions;
    const book = ["magic missile", "shield", "sleep", "mage armor", "detect magic", "burning hands"].map(spell);
    const s = sheetOf(["wizard"], {
      1: [{ type: "spells", source: "x", value: { class: CLASSES.wizard.ref, cantrips: [spell("light")], spells: book } }],
    });
    s.spellbookExtra = [spell("fireball")];
    s.prepared = { "class:wizard|xphb": [spell("shield").ref] };
    const [b] = blocks(s);
    expect(b).toMatchObject({
      mode: "spellbook", ability: "int", cantripLimit: p.cantrips![0], preparedLimit: p.prepared![0], dc: 13,
      prepared: [spell("shield").ref], known: [],
    });
    expect(b.cantrips.map((c) => c.name)).toEqual(["light"]);
    expect(b.spellbook).toHaveLength(7);
    // Y entre los que tiene el personaje salen los trucos, el libro y los preparados
    const own = spellRefs(derive(s, entries).spells).map((r) => r.key);
    expect(new Set(own)).toEqual(new Set(["light", ...["magic missile", "shield", "sleep", "mage armor", "detect magic", "burning hands", "fireball"]].map((n) => spell(n).ref.key)));
  });
  it("Paladín 1 y 2: preparados de su progresión (XPHB: lanza desde el nivel 1)", () => {
    const p = classData("class:paladin|xphb").progressions;
    expect(blocks(sheetOf(["paladin"]))[0]).toMatchObject({ preparedLimit: p.prepared![0], cantripLimit: 0, maxSpellLevel: 1 });
    expect(blocks(sheetOf(["paladin", "paladin"]))[0]).toMatchObject({ preparedLimit: p.prepared![1], mode: "list", ability: "cha" });
    expect(derive(sheetOf(["paladin"]), entries).spells.slots).toEqual({ levels: { 1: 2 }, pact: null });
  });
  it("Paladín 5: nivel máximo 2 (½ hacia arriba)", () => {
    expect(blocks(sheetOf(times("paladin", 5)))[0].maxSpellLevel).toBe(2);
  });
  it("Paladín 2: Castigo divino siempre preparado de la clase, que no cuenta", () => {
    const s = sheetOf(["paladin", "paladin"]);
    s.prepared = { "class:paladin|xphb": [spell("bless").ref] };
    const [b] = blocks(s);
    expect(b.always).toEqual([{ spell: { ref: ref("spell:divine smite|xphb"), name: "Divine smite" }, origin: "Paladín" }]);
    expect(b.prepared).toEqual([spell("bless").ref]);
    expect(b.preparedLimit).toBe(classData("class:paladin|xphb").progressions.prepared![1]);
    expect(blocks(sheetOf(["paladin"]))[0].always).toEqual([]);
  });
  it("Caballero arcano: bloque de la subclase con sus límites y espacios de tercio", () => {
    const s = sheetOf(times("fighter", 4), { 3: [{ type: "subclass", source: "class:subclass", value: EK }] });
    const sub = entries.get(`${B}:${EK.ref.key}`)!.data as SubclassData;
    const [b] = blocks(s);
    expect(b).toMatchObject({
      class: EK.ref, name: "Caballero arcano", ability: "int", mode: "levelUp", maxSpellLevel: 1,
      cantripLimit: sub.progressions.cantrips![3], preparedLimit: sub.progressions.prepared![3],
    });
    expect(b.cantripLimit).toBe(2);
    expect(b.preparedLimit).toBe(4);
    // Una sola clase lanzadora: tabla del Caballero arcano (⌈4/3⌉ = 2 → 3 espacios)
    expect(spellSlots(s, entries)).toEqual({ levels: { 1: 3 }, pact: null });
    // Multiclase con Clérigo 1: ⌊4/3⌋ + 1 = 2 → 3 espacios
    expect(spellSlots(sheetOf([...times("fighter", 4), "cleric"], { 3: [{ type: "subclass", source: "class:subclass", value: EK }] }), entries))
      .toEqual({ levels: { 1: 3 }, pact: null });
    expect(blocks(sheetOf(times("fighter", 2)))).toEqual([]);
  });
  it("sustitución de un truco y de un conjuro en la misma subida", () => {
    const s = sheetOf(["sorcerer", "sorcerer"], {
      1: [{ type: "spells", source: "x", value: { class: CLASSES.sorcerer.ref, cantrips: [spell("light"), spell("mage hand")], spells: [spell("sleep")] } }],
      2: [{ type: "spells", source: "x", value: { class: CLASSES.sorcerer.ref, cantrips: [], spells: [spell("shield")], replaceCantrip: { out: spell("light"), in: spell("fire bolt") }, replace: { out: spell("sleep"), in: spell("grease") } } }],
    });
    const [b] = blocks(s);
    expect(b.cantrips.map((c) => c.name)).toEqual(["mage hand", "fire bolt"]);
    expect(b.known.map((k) => k.name)).toEqual(["shield", "grease"]);
  });
  it("modo levelUp: aprendidos con sustitución y preparados = aprendidos", () => {
    const s = sheetOf(["sorcerer", "sorcerer"], {
      1: [{ type: "spells", source: "x", value: { class: CLASSES.sorcerer.ref, cantrips: [spell("light")], spells: [spell("sleep"), spell("shield")] } }],
      2: [{ type: "spells", source: "x", value: { class: CLASSES.sorcerer.ref, cantrips: [], spells: [spell("grease")], replace: { out: spell("sleep"), in: spell("chromatic orb") } } }],
    });
    const [b] = blocks(s);
    expect(b.mode).toBe("levelUp");
    expect(b.known.map((k) => k.name)).toEqual(["shield", "grease", "chromatic orb"]);
    expect(b.prepared).toEqual(b.known.map((k) => k.ref));
  });
  it("subclase de dominio: siempre preparados hasta el nivel de clase, que no cuentan", () => {
    const life: Named = { ref: ref("subclass:life domain|cleric|xphb"), name: "Dominio de la vida" };
    expect(entries.has(`${B}:${life.ref.key}`)).toBe(true);
    const s = sheetOf(times("cleric", 3), { 3: [{ type: "subclass", source: "class:subclass", value: life }] });
    s.prepared = { "class:cleric|xphb": [spell("bless").ref] };
    const [b] = blocks(s);
    expect(b.always.map((a) => a.spell.ref.key).sort())
      .toEqual(["spell:aid|xphb", "spell:bless|xphb", "spell:cure wounds|xphb", "spell:lesser restoration|xphb"]);
    expect(b.always.every((a) => a.origin === "Dominio de la vida")).toBe(true);
    // Bendición está preparada y también siempre preparada: no ocupa sitio
    expect(b.prepared).toEqual([]);
    expect(b.preparedLimit).toBe(classData("class:cleric|xphb").progressions.prepared![2]);
  });
  it("Druida 2: Hablar con los animales siempre preparado; Encontrar familiar no", () => {
    expect(blocks(sheetOf(times("druid", 2)))[0].always.map((a) => a.spell.ref.key)).toEqual(["spell:speak with animals|xphb"]);
  });
  it("Círculo de la Tierra: sin tierra elegida, ninguna lista; con ella, la suya hasta el nivel de clase", () => {
    const land: Named = { ref: ref("subclass:circle of the land|druid|xphb"), name: "Círculo de la Tierra" };
    const s = sheetOf(times("druid", 3), { 3: [{ type: "subclass", source: "class:subclass", value: land }] });
    const [b] = blocks(s);
    expect(b.always.map((a) => a.spell.ref.key)).toEqual(["spell:speak with animals|xphb"]);
    expect(b.spellOptions).toMatchObject({
      subclass: land.ref, names: ["Arid Land", "Polar Land", "Temperate Land", "Tropical Land"], current: null,
    });
    expect(b.spellOptions?.spells["Polar Land"].map((r) => r.key))
      .toEqual(["spell:fog cloud|xphb", "spell:hold person|xphb", "spell:ray of frost|xphb"]);
    s.spellOption = { [land.ref.key]: "Polar Land" };
    const [c] = blocks(s);
    expect(c.always.filter((a) => a.origin !== "Druida").map((a) => [a.spell.ref.key, a.origin])).toEqual([
      ["spell:fog cloud|xphb", "Círculo de la Tierra"], ["spell:hold person|xphb", "Círculo de la Tierra"],
      ["spell:ray of frost|xphb", "Círculo de la Tierra"],
    ]);
    expect(c.spellOptions?.current).toBe("Polar Land");
  });
  it("sin clases lanzadoras: ningún bloque", () => {
    expect(blocks(sheetOf(["barbarian"]))).toEqual([]);
  });
  it("casterBlocks recibe las características y la competencia ya calculadas", () => {
    const s = sheetOf(["cleric"]);
    const d = derive(s, entries);
    expect(casterBlocks(s, d, entries)).toEqual(d.spells.blocks);
  });
});

describe("espacios", () => {
  it("multiclase Paladín 3 + Hechicero 2 → lanzador 4: 4/3", () => {
    const s = sheetOf(["paladin", "paladin", "paladin", "sorcerer", "sorcerer"]);
    expect(spellSlots(s, entries)).toEqual({ levels: { 1: 4, 2: 3 }, pact: null });
  });
  it("Brujo 2: Magia de pacto y sin espacios normales", () => {
    expect(spellSlots(sheetOf(["warlock", "warlock"]), entries)).toEqual({ levels: {}, pact: { count: 2, level: 1 } });
  });
  it("Brujo y Clérigo: la Magia de pacto va aparte", () => {
    expect(spellSlots(sheetOf(["warlock", "cleric"]), entries)).toEqual({ levels: { 1: 2 }, pact: { count: 1, level: 1 } });
  });
  it("sin lanzadores: sin espacios", () => {
    expect(spellSlots(sheetOf(["barbarian"]), entries)).toEqual({ levels: {}, pact: null });
  });
  it("los espacios gastados salen de la hoja", () => {
    const s = sheetOf(["cleric"]);
    s.slotsUsed = { 1: 1 };
    expect(derive(s, entries).spells.used).toEqual({ 1: 1 });
  });
});

describe("otros conjuros", () => {
  it("Elfo Alto: conjuros del legado hasta el nivel total con su origen", () => {
    const high: Named = { ref: ref("lineage:high elf|xphb"), name: "Alto elfo" };
    expect(otherSpells(sheetOf(["barbarian"], {}, high), entries)).toEqual([]);
    const other = otherSpells(sheetOf(times("barbarian", 3), {}, high), entries);
    expect(other).toEqual([{ spell: { ref: ref("spell:detect magic|xphb"), name: "Detect magic" }, origin: "Legado: Alto elfo", giver: high.ref, innate: true }]);
  });
  it("sin lanzador con Iniciado en la magia: tiene conjuros y ningún bloque", () => {
    const s = sheetOf(["barbarian"]);
    expect(derive(s, entries).hasSpells).toBe(false);
    s.background = { ref: ref("background:acolyte|xphb"), name: "Acólito", abilities: {}, equipment: "A" };
    const d = derive(s, entries);
    expect(d.hasSpells).toBe(true);
    expect(d.spells.blocks).toEqual([]);
  });
  it("conjuros elegidos con Iniciado en la magia (Acólito), con su origen", () => {
    const initiate = ref("feat:magic initiate; cleric|xphb");
    const s = sheetOf(["barbarian"], { 1: [{
      type: "featSpells", source: "featSpells:feat:magic initiate; cleric|xphb",
      value: { feat: initiate, cantrips: [spell("light"), spell("guidance")], spells: [spell("bless")], ability: "wis" },
    }] });
    s.background = { ref: ref("background:acolyte|xphb"), name: "Acólito", abilities: {}, equipment: "A" };
    expect(otherSpells(s, entries).map((o) => [o.spell.name, o.origin])).toEqual([
      ["light", "Dote: Magic Initiate; Cleric"], ["guidance", "Dote: Magic Initiate; Cleric"], ["bless", "Dote: Magic Initiate; Cleric"],
    ]);
    // (los de especie, legado y dotes tienen un uso gratis por descanso largo; los trucos lo descartan en la tabla)
    expect(otherSpells(s, entries).every((o) => o.innate)).toBe(true);
    // Si ya no tiene la dote, no los conserva
    s.background = { ref: ref("background:none|xphb"), name: "Ninguno", abilities: {}, equipment: "A" };
    expect(otherSpells(s, entries)).toEqual([]);
  });
  it("Iniciado en la magia: con los cambios hechos al subir", () => {
    const initiate = ref("feat:magic initiate; cleric|xphb");
    const SOURCE = "featSpells:feat:magic initiate; cleric|xphb";
    const s = sheetOf(times("barbarian", 3), {
      1: [{ type: "featSpells", source: SOURCE, value: { feat: initiate, cantrips: [spell("light"), spell("guidance")], spells: [spell("bless")] } }],
      3: [{ type: "featSpells", source: SOURCE, value: { feat: initiate, cantrips: [], spells: [], replace: { out: spell("bless"), in: spell("command") } } }],
    });
    s.background = { ref: ref("background:acolyte|xphb"), name: "Acólito", abilities: {}, equipment: "A" };
    expect(otherSpells(s, entries).map((o) => o.spell.name)).toEqual(["light", "guidance", "command"]);
  });
  it("Pacto del tomo: los conjuros elegidos con la invocación, con su nombre como origen, mientras la conserva", () => {
    const tome: Named = { ref: ref("optionalFeature:pact of the tome|xphb"), name: "Pacto del tomo" };
    const INVOCATIONS = "progression:eldritch invocations|warlock|xphb";
    const s = sheetOf(times("warlock", 2), {
      1: [
        { type: "optionalFeature", source: INVOCATIONS, value: [tome] },
        { type: "featSpells", source: "featSpells:optionalFeature:pact of the tome|xphb", value: {
          feat: tome.ref, cantrips: [spell("light"), spell("guidance"), spell("thaumaturgy")], spells: [spell("find familiar"), spell("alarm")],
        } },
      ],
    });
    expect(otherSpells(s, entries)).toEqual(["light", "guidance", "thaumaturgy", "find familiar", "alarm"]
      .map((n) => ({ spell: spell(n), origin: "Pacto del tomo", giver: tome.ref, ability: "cha" })));
    // Sustituida por otra invocación, los pierde
    const step: Named = { ref: ref("optionalFeature:ascendant step|xphb"), name: "Paso ascendente" };
    s.levels[1].choices.push({ type: "optionalFeature", source: INVOCATIONS, value: [step], replaced: [tome] });
    expect(otherSpells(s, entries).map((o) => o.origin)).toEqual(["Invocación: Paso ascendente"]);
  });
  it("dote con conjuros fijos: Tocado por los feéricos → Paso brumoso", () => {
    const fey: Named = { ref: ref("feat:fey-touched|xphb"), name: "Tocado por los feéricos" };
    const s = sheetOf(times("barbarian", 4), { 4: [{ type: "asi", source: "x", value: { feat: fey } }] });
    expect(otherSpells(s, entries)).toEqual([
      { spell: { ref: ref("spell:misty step|xphb"), name: "Misty step" }, origin: "Dote: Tocado por los feéricos", giver: fey.ref, innate: true },
    ]);
    expect(derive(s, entries).hasSpells).toBe(true);
  });
  it("invocación con conjuro (Paso ascendente → Levitar), con su origen", () => {
    const step: Named = { ref: ref("optionalFeature:ascendant step|xphb"), name: "Paso ascendente" };
    const s = sheetOf(times("warlock", 5), {
      5: [{ type: "optionalFeature", source: "progression:eldritch invocations|warlock|xphb", value: [step] }],
    });
    expect(otherSpells(s, entries)).toEqual([
      { spell: { ref: ref("spell:levitate|xphb"), name: "Levitate" }, origin: "Invocación: Paso ascendente", giver: step.ref, ability: "cha" },
    ]);
  });
  it("con legado que da conjuros: tiene conjuros", () => {
    const wood: Named = { ref: ref("lineage:wood elf|xphb"), name: "Elfo silvano" };
    const d = derive(sheetOf(["barbarian"], {}, wood), entries);
    expect(d.hasSpells).toBe(true);
    expect(d.spells.other.map((o) => o.origin)).toEqual(["Legado: Elfo silvano"]);
  });
});

describe("spellListOf", () => {
  it("usa el identificador, la tabla de subclases o, si no hay identificador (o está vacío), la clave", () => {
    expect(spellListOf({ book: "b", key: "class:cleric|xphb" }, "cleric")).toBe("cleric");
    expect(spellListOf({ book: "b", key: "class:cleric|xphb" }, "")).toBe("cleric");
    expect(spellListOf({ book: "b", key: "class:cleric|xphb" }, undefined)).toBe("cleric");
    expect(spellListOf({ book: "b", key: "subclass:eldritch knight|fighter|xphb" }, "eldritch knight")).toBe("wizard");
  });
});
