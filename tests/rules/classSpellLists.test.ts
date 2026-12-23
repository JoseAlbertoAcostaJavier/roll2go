import { describe, expect, it } from "vitest";
import { extraListsOf, withExtraLists } from "@/lib/rules/catalog/classSpellLists";
import type { ClassData } from "@/lib/rules/types";

const spell = { ref: { book: "phb", key: "spell:light|xphb" }, data: { classes: ["wizard"] } };
const lists = extraListsOf([
  { identifier: "blood-hunter", data: { extraSpells: [spell.ref] } as ClassData },
  { identifier: "wizard", data: { extraSpells: [spell.ref] } as ClassData },
  { identifier: "fighter", data: {} as ClassData },
]);

describe("listas de conjuros de las clases importadas", () => {
  it("la clase añade su lista a los conjuros, sin repetir y sin tocarlos", () => {
    expect(withExtraLists([spell], lists)[0].data).toEqual({ classes: ["wizard", "blood-hunter"] });
    expect(spell.data.classes).toEqual(["wizard"]);
  });

  it("no toca lo que no está en ninguna lista, ni un conjuro igual de otro libro", () => {
    const other = { ...spell, ref: { ...spell.ref, book: "otro" } };
    const feat = { ref: { book: "phb", key: "feat:x" }, data: { category: "general" } };
    expect(withExtraLists([other, feat], lists)).toEqual([other, feat]);
    expect(withExtraLists([feat], lists)[0]).toBe(feat);
  });
});
