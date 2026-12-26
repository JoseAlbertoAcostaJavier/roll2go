import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { backgroundRow, onlySummaryList, sortBackgroundRows } from "@/lib/rules/catalog/backgroundRows";
import loreEs from "@/lib/rules/i18n/es-lore.json";

const entry = (key: string, data: object, over: Partial<CatalogEntry> = {}) =>
  ({
    ref: { book: "b", key }, name: "Acolyte", nameEs: "Acólito", bookName: "Manual del Jugador 2024", srd52: true,
    data, description: "Text", descriptionEs: "Texto", identifier: "", page: null, parent: null, ...over,
  }) as CatalogEntry;

const data2024 = {
  abilities: ["int", "wis", "cha"], feat: { book: "b", key: "feat:magic initiate|xphb" }, skills: ["insight", "religion"],
  tools: ["calligrapher's supplies"], equipment: { B: [{ value: 5000 }], A: [{ ref: { book: "b", key: "item:book|xphb" } }] },
};

describe("backgroundRow", () => {
  it("muestra la narración traducida sin la marca EN y conserva el original como alternativa", () => {
    const original = "You devoted yourself to service in a temple.";
    const translated = loreEs["background:acolyte|xphb"];
    const row = backgroundRow(entry("background:acolyte|xphb", data2024, { lore: original, loreEs: translated }), () => "");
    expect(row).toMatchObject({ lore: translated, loreTranslated: true });
    const untranslated = backgroundRow(entry("background:acolyte|xphb", data2024, { lore: original, loreEs: "" }), () => "");
    expect(untranslated).toMatchObject({ lore: original, loreTranslated: false });
    expect(backgroundRow(entry("background:acolyte|xphb", data2024), () => "")).toMatchObject({ lore: "", loreTranslated: true });
  });

  it("resume dote, habilidades, características, herramientas y equipo, con sus facetas y la marca de 2024", () => {
    const row = backgroundRow(entry("background:acolyte|xphb", data2024), (r) => (r.key.startsWith("feat") ? "Iniciado en la magia" : "Libro"));
    expect(row).toMatchObject({
      name: "Acólito", nameEn: "Acolyte", is2024: true, feat: "Iniciado en la magia",
      abilities: ["Inteligencia", "Sabiduría", "Carisma"], equipment: ["(A) Libro", "(B) 50 po"], description: "Texto", translated: true,
      facets: { book: ["Manual del Jugador 2024"], skills: ["insight", "religion"], abilities: ["int", "wis", "cha"], feat: ["yes"] },
    });
    expect(row.skills).toHaveLength(2);
  });

  it("un trasfondo de antes de 2024 no lista las seis características ni dote, y su texto sin traducir se marca", () => {
    const old = { abilities: ["str", "dex", "con", "int", "wis", "cha"], feat: null, skills: ["stealth"], tools: [], equipment: {} };
    const row = backgroundRow(entry("background:urchin|phb", old, { name: "Urchin", nameEs: null, descriptionEs: "" }), () => "");
    expect(row).toMatchObject({ name: "Urchin", nameEn: "", is2024: false, feat: null, abilities: [], equipment: [], description: "Text", translated: false });
  });
});

describe("descripción", () => {
  it("si es solo la lista de resumen no se repite; si trae rasgos después, se conserva entera", () => {
    const summary = "[list]\n[*][b]Dote:[/b] Iniciado en la magia\n[*][b]Equipo:[/b] 50 po\n[/list]";
    expect(onlySummaryList(summary)).toBe(true);
    expect(backgroundRow(entry("background:acolyte|xphb", data2024, { descriptionEs: summary }), () => "").description).toBe("");
    const old = `${summary}\n[b]Shelter of the Faithful.[/b] You command respect…`;
    expect(onlySummaryList(old)).toBe(false);
    expect(backgroundRow(entry("background:acolyte|phb", data2024, { descriptionEs: old }), () => "").description).toBe(old);
  });
});

describe("sugerencias", () => {
  it("van en la fila, y sin ellas es null", () => {
    const suggestions = { ideals: ["Uno"] };
    expect(backgroundRow(entry("background:a|x", { ...data2024, suggestions }), () => "").suggestions).toEqual(suggestions);
    expect(backgroundRow(entry("background:a|x", data2024), () => "").suggestions).toBeNull();
  });
});

describe("sortBackgroundRows", () => {
  it("ordena por nombre sin tildes y, a igual nombre, el de 2024 primero", () => {
    const rows = [
      backgroundRow(entry("background:acolyte|phb", { ...data2024, feat: null }, { nameEs: "Acólito", bookName: "Player's Handbook" }), () => ""),
      backgroundRow(entry("background:sage|xphb", data2024, { nameEs: "Sabio" }), () => ""),
      backgroundRow(entry("background:acolyte|xphb", data2024), () => ""),
    ];
    expect(sortBackgroundRows(rows).map((r) => `${r.name}·${r.is2024}`)).toEqual(["Acólito·true", "Acólito·false", "Sabio·true"]);
  });
});
