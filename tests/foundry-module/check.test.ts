import { describe, expect, it } from "vitest";
import { compare, expectedValues, readValues } from "@/foundry-module/src/check";
import { SECTIONS, type Section } from "@/foundry-module/src/types";
import { build } from "../dnd2024/export/sample";

const all = new Set<Section>(SECTIONS);
const values = expectedValues(build().expected);

describe("compare", () => {
  it("iguales: nada que decir", () => expect(compare(values, structuredClone(values), all)).toEqual([]));
  it("PG distintos: una diferencia", () => {
    expect(compare({ ...values, hpMax: 44 }, { ...values, hpMax: 42 }, all)).toEqual([{ label: "hpMax", detail: "", roll2go: 44, foundry: 42 }]);
  });
  it("por característica; lo que no se ha importado no se compara", () => {
    const other = { ...values, abilities: { ...values.abilities, str: 30 } };
    expect(compare(values, other, all)).toEqual([{ label: "abilities", detail: "str", roll2go: values.abilities.str, foundry: 30 }]);
    expect(compare(values, { ...other, saves: {} }, new Set(SECTIONS.filter((s) => s !== "abilities")))).toEqual([]);
  });
  it("un espacio de conjuro que falta en FoundryVTT cuenta como 0", () => {
    expect(compare({ ...values, slots: { 1: 4 } }, { ...values, slots: {} }, all)).toContainEqual({ label: "slots", detail: "1", roll2go: 4, foundry: 0 });
  });
});

describe("readValues", () => {
  it("lee los valores calculados de dnd5e", () => {
    const values = readValues({
      system: {
        details: { level: 3 }, attributes: { hp: { max: 20 }, ac: { value: 15 }, init: { total: 2 }, movement: { speeds: { walk: 30 } } },
        abilities: { wis: { value: 14, save: { value: 4 } } }, skills: { prc: { total: 6 } }, spells: { spell1: { max: 4 }, pact: { max: 2 } },
      },
      items: [{ flags: { "roll2go-importer": { instanceId: "class:cleric@x" } }, system: { spellcasting: { save: 12 } } }, { flags: {}, system: {} }],
    });
    expect(values).toMatchObject({
      level: 3, hpMax: 20, ac: 15, initiative: 2, speed: 30, abilities: { wis: 14 }, saves: { wis: 4 }, skills: { perception: 6 },
      slots: { 1: 4, pact: 2 }, spellDc: { "class:cleric@x": 12 },
    });
  });
});
