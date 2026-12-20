import { describe, expect, it } from "vitest";
import { catalogSpells, spellListOptions } from "@/lib/rules/catalog/spellCatalog";
import type { SpellOption } from "@/lib/rules/catalog/types";

const spell = (name: string, nameEs: string | null, components: string, classes: string[]) =>
  ({ ref: { book: "b", key: `spell:${name}|x` }, name, nameEs, data: { components, classes } }) as unknown as SpellOption;

describe("página Conjuros", () => {
  const spells = [
    spell("Zap", null, "V", ["demon-hunter"]),
    spell("Aid", "Ayuda", "V, S, M (a strip (white) of cloth)", ["wizard", "artificer", "subclass:life-domain"]),
    spell("Wish", "Ágil", "S, M (x), R", ["wizard"]),
  ];

  it("ordena por nombre en español y quita el texto del material", () => {
    expect(catalogSpells(spells).map((s) => [s.nameEs ?? s.name, s.data.components])).toEqual([
      ["Ágil", "S, M, R"], ["Ayuda", "V, S, M"], ["Zap", "V"],
    ]);
  });

  it("ofrece las clases de las listas, sin subclases y con su nombre", () => {
    const classes = [
      { ref: { book: "b", key: "class:wizard|xphb" }, name: "Wizard", nameEs: "Mago" },
      { ref: { book: "c", key: "class:wizard|phb" }, name: "Wizard", nameEs: null },
      { ref: { book: "d", key: "class:demon hunter|wow" }, name: "Demon Hunter", nameEs: null },
      { ref: { book: "e", key: "class:artificer|efa" }, name: "Artificer", nameEs: null },
    ];
    expect(spellListOptions(spells, classes)).toEqual([
      { id: "artificer", label: "Artífice" }, { id: "demon-hunter", label: "Demon Hunter" }, { id: "wizard", label: "Mago" },
    ]);
  });
});
