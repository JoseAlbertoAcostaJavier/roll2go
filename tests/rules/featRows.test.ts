import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { featCategory, featRequirement, featRow, sortFeatRows } from "@/lib/rules/catalog/featRows";
import { normalizeFeat } from "@/lib/rules/import/normalize";
import type { FeatData } from "@/lib/rules/types";

const entry = (key: string, data: Partial<FeatData>, over: Partial<CatalogEntry> = {}) =>
  ({
    ref: { book: "b", key }, name: "Grappler", nameEs: "Apresador", bookName: "Manual del Jugador 2024", srd52: true,
    data: { category: "general", repeatable: false, ...data }, description: "Text", descriptionEs: "Texto",
    identifier: "", page: null, parent: null, ...over,
  }) as CatalogEntry;

describe("featCategory", () => {
  it("usa el código de 5etools y lo que no encaja va a «Otros rasgos»", () => {
    expect(featCategory({ category: "general", categoryCode: "G", repeatable: false })).toBe("general");
    expect(featCategory({ category: "origin", categoryCode: "O", repeatable: false })).toBe("origin");
    expect(featCategory({ category: "fightingStyle", categoryCode: "FS:P", repeatable: false })).toBe("fightingStyle");
    expect(featCategory({ category: "epicBoon", categoryCode: "EB", repeatable: false })).toBe("epicBoon");
    expect(featCategory({ category: "general", categoryCode: "D", repeatable: false })).toBe("other");
    expect(featCategory({ category: "general", categoryCode: "DG", repeatable: false })).toBe("other");
  });

  it("sin código, la del catálogo; si pide una especie, «Dotes de Especie» aunque sea de origen", () => {
    expect(featCategory({ category: "general", repeatable: false })).toBe("general");
    expect(featCategory({ category: "general", repeatable: false, prerequisite: "Species: Halfling" })).toBe("species");
    expect(featCategory({ category: "origin", categoryCode: "O", repeatable: false, prerequisite: "Species: Human" })).toBe("species");
  });
});

describe("featRequirement", () => {
  it("separa el nivel y junta lo común de las alternativas", () => {
    expect(featRequirement("Level 4+, STR 13+; or Level 4+, DEX 13+")).toEqual({ requirement: "Fuerza 13+ o Destreza 13+", level: 4 });
    expect(featRequirement("Level 19+")).toEqual({ requirement: "", level: 19 });
    expect(featRequirement("Level 4+, heavy armor")).toEqual({ requirement: "Competencia con armaduras pesadas", level: 4 });
    expect(featRequirement("Level 11+, Spellcasting")).toEqual({ requirement: "Lanzamiento de conjuros", level: 11 });
  });

  it("sin requisito no hay nivel; si una alternativa no pide nivel, tampoco", () => {
    expect(featRequirement(undefined)).toEqual({ requirement: "", level: null });
    expect(featRequirement("Species: Elf (Drow) or Half-Elf")).toEqual({ requirement: "Especie: Elfo (drow) o Semielfo", level: null });
    expect(featRequirement("Level 4+; or Spellcasting, Pact Magic")).toEqual({
      requirement: "Nivel 4+ o Lanzamiento de conjuros, Magia de pacto", level: null,
    });
  });

  it("deja tal cual lo que no reconoce", () => {
    expect(featRequirement("Some odd thing").requirement).toBe("Some odd thing");
  });
});

describe("featRow", () => {
  it("resume nombres, libro, categoría, requisito, nivel, texto y facetas", () => {
    const row = featRow(entry("feat:grappler|xphb", { categoryCode: "G", prerequisite: "Level 4+, STR 13+; or Level 4+, DEX 13+" }));
    expect(row).toMatchObject({
      name: "Apresador", nameEn: "Grappler", is2024: true, category: "general", requirement: "Fuerza 13+ o Destreza 13+", level: 4,
      description: "Texto", translated: true, facets: { book: ["Manual del Jugador 2024"], category: ["general"] },
    });
  });

  it("sin traducción, el nombre y el texto en inglés se marcan", () => {
    const row = featRow(entry("feat:bountiful luck|xge", { prerequisite: "Species: Halfling" }, { name: "Bountiful Luck", nameEs: null, descriptionEs: "" }));
    expect(row).toMatchObject({ name: "Bountiful Luck", nameEn: "", is2024: false, category: "species", description: "Text", translated: false });
  });
});

describe("sortFeatRows", () => {
  const rows = [
    featRow(entry("feat:grappler|xphb", { prerequisite: "Level 4+" }, { nameEs: "Apresador" })),
    featRow(entry("feat:alert|xphb", { categoryCode: "O" }, { name: "Alert", nameEs: "Alerta" })),
    featRow(entry("feat:boon|xphb", { prerequisite: "Level 19+" }, { name: "Boon", nameEs: "Don" })),
    featRow(entry("feat:alert|phb", {}, { name: "Alert", nameEs: "Alerta", bookName: "Player's Handbook" })),
  ];

  it("por nombre sin tildes y, a igual nombre, la de 2024 primero", () => {
    expect(sortFeatRows(rows).map((r) => `${r.name}·${r.is2024}`)).toEqual(["Alerta·true", "Alerta·false", "Apresador·true", "Don·true"]);
  });

  it("por nivel, las que no piden nivel como nivel 1 y, a igual nivel, por nombre", () => {
    expect(sortFeatRows(rows, "level").map((r) => `${r.name}·${r.level}`)).toEqual(["Alerta·null", "Alerta·null", "Apresador·4", "Don·19"]);
  });
});

describe("importador", () => {
  it("guarda la especie que pide la dote en su requisito", () => {
    const data = (raw: object) => normalizeFeat({ name: "X", source: "XGE", entries: ["x"], ...raw }).data as FeatData;
    expect(data({ prerequisite: [{ race: [{ name: "elf", subrace: "drow" }, { name: "half-elf" }] }] }).prerequisite).toBe("Species: Elf (Drow) or Half-Elf");
    expect(data({ prerequisite: [{ race: [{ name: "dwarf" }, { name: "small race", displayEntry: "a Small race" }] }] }).prerequisite).toBe("Species: Dwarf or Small Race");
  });
});
