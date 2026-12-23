import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { exportTraits, splitTraits } from "@/lib/rules/dnd2024/export/traits";
import descriptions from "@/lib/rules/i18n/es-descriptions.json";
import names from "@/lib/rules/i18n/es-species-traits.json";

const species = (extra: Partial<CatalogEntry> = {}, traits = ["Size", "Celestial Revelation", "Breath Weapon"]) => ({
  ref: { book: "b", key: "species:aasimar|xphb" }, name: "Aasimar", nameEs: "Aasimar", foundry: null, data: { traits },
  description: "[b]Size.[/b] Medium.\n\n[b]Celestial Revelation.[/b] When you reach character level 3, you can transform.\n\n"
    + "[b]Breath Weapon.[/b] It increases when you reach character levels 5 (2d10).",
  descriptionEs: "", ...extra,
}) as unknown as CatalogEntry;
const at = (level: number, e = species()) => exportTraits(e, level).map((t) => t.name);

describe("splitTraits", () => {
  it("separa por los nombres conocidos y deja dentro las negritas que no lo son", () => {
    const t = splitTraits("Intro.\n\n[b]Lineage.[/b] Uno.\n\n[b]Rock.[/b] Dos.\n\n[b]Trance.[/b] Tres.", ["Trance", "Lineage", "Nada"]);
    expect([...t]).toEqual([["Lineage", "Uno.\n\n[b]Rock.[/b] Dos."], ["Trance", "Tres."]]);
  });
});

describe("exportTraits", () => {
  it("solo los que ya se tienen, y sin los que describen a la especie", () => {
    expect(at(2)).toEqual(["Breath Weapon"]);
    expect(at(3)).toEqual(["Celestial Revelation", "Breath Weapon"]);
  });
  it("«Starting at 5th level» también es un nivel", () => {
    const e = species({ description: "[b]Flight.[/b] Starting at 5th level, you fly." }, ["Flight"]);
    expect([at(4, e), at(5, e)]).toEqual([[], ["Flight"]]);
  });
  it("con traducción, nombre y texto en español; si falta un título, ese va en inglés", () => {
    const [revelation, breath] = exportTraits(species({ descriptionEs: "[b]Revelación celestial.[/b] A partir del nivel 3." }), 3);
    expect(revelation).toEqual({ name: "Celestial Revelation", nameEs: "Revelación celestial", text: "<p>A partir del nivel 3.</p>" });
    expect(breath).toEqual({ name: "Breath Weapon", nameEs: null, text: "<p>It increases when you reach character levels 5 (2d10).</p>" });
  });
  it("lleva los datos de FoundryVTT de su rasgo", () => {
    const e = species({ foundry: { traits: [{ name: "Breath Weapon", activities: [1] }] } });
    expect(exportTraits(e, 1)).toMatchObject([{ name: "Breath Weapon", foundry: { activities: [1] } }]);
  });
  it("en un legado solo salen los que tienen datos, sin texto", () => {
    const e = species({ ref: { book: "b", key: "lineage:dragonborn (black)|xphb" }, data: { traitName: "Breath Weapon", spells: [] }, foundry: { traits: [{ name: "Breath Weapon", activities: [] }] } });
    expect(exportTraits(e, 1)).toEqual([{ name: "Breath Weapon", nameEs: null, text: "", foundry: { activities: [] } }]);
  });
  it("una especie sin rasgos apuntados no da ninguno", () => {
    expect(exportTraits(species({ data: {} } as Partial<CatalogEntry>), 1)).toEqual([]);
  });
});

describe("traducción de los rasgos del Manual", () => {
  const all = descriptions as Record<string, string>;
  it("cada título está en el texto en español de alguna especie, y ninguno sobra", () => {
    const text = Object.entries(all).filter(([k]) => k.startsWith("species:")).map(([, v]) => v).join("\n\n");
    for (const es of Object.values(names)) expect(text).toContain(`[b]${es}.[/b]`);
  });
});
