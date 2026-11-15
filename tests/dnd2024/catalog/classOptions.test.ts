import { describe, expect, it } from "vitest";
import { classOptionGroups, optionsOf } from "@/lib/rules/dnd2024/catalog/classOptions";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ClassData } from "@/lib/rules/types";

const progressions = (optionalFeatures: unknown[], feats: unknown[]) => ({ progressions: { optionalFeatures, feats } }) as unknown as ClassData;
const entry = (key: string, data: unknown, nameEs: string) => ({ ref: { book: "b", key }, name: key, nameEs, data }) as unknown as CatalogEntry;

describe("classOptionGroups", () => {
  it("una pestaña por cada tipo de opción, sin los dones épicos, con su nombre en español y su primer nivel", () => {
    const data = progressions(
      [{ name: "Metamagic", featureType: ["MM"], levels: { 10: 4, 2: 2 } }, { name: "Epic Boon", featureType: ["EB"], levels: { 19: 1 } }],
      [{ category: ["FS", "FS:P"], levels: { 2: 1 } }, { category: ["EB"], levels: { 19: 1 } }],
    );
    expect(classOptionGroups(data)).toEqual([
      { id: "mm", title: "Metamagia", level: 2, featureTypes: ["MM"], featCodes: [] },
      { id: "fs", title: "Estilos de combate", level: 2, featureTypes: [], featCodes: ["FS", "FS:P"] },
    ]);
  });
  it("un tipo sin nombre conocido usa el de los datos", () => {
    expect(classOptionGroups(progressions([{ name: "Esoteric Theory", featureType: ["ET"], levels: { 2: 2 } }], []))[0].title).toBe("Esoteric Theory");
  });
  it("sin opciones, ninguna pestaña", () => {
    expect(classOptionGroups(progressions([], []))).toEqual([]);
  });
});

describe("optionsOf", () => {
  const options = [
    entry("optionalFeature:quickened spell|xphb", { featureType: ["MM"] }, "Conjuro acelerado"),
    entry("optionalFeature:agonizing blast|xphb", { featureType: ["EI"], prerequisite: { level: 2 } }, "Descarga agónica"),
    entry("optionalFeature:armor of shadows|xphb", { featureType: ["EI"] }, "Armadura de sombras"),
  ];
  const feats = [entry("feat:archery|xphb", { category: "fightingStyle", categoryCode: "FS" }, "Combate con arco"), entry("feat:alert|xphb", { category: "origin" }, "Alerta")];
  it("las opciones del tipo, con su nivel (el del requisito o el de la pestaña), ordenadas por nivel y nombre", () => {
    const g = { id: "ei", title: "Invocaciones", level: 1, featureTypes: ["EI"], featCodes: [] };
    expect(optionsOf(g, options, feats).map((o) => [o.entry.nameEs, o.level])).toEqual([["Armadura de sombras", 1], ["Descarga agónica", 2]]);
  });
  it("los estilos de combate salen de las dotes por su código", () => {
    const g = { id: "fs", title: "Estilos de combate", level: 2, featureTypes: [], featCodes: ["FS"] };
    expect(optionsOf(g, options, feats).map((o) => o.entry.nameEs)).toEqual(["Combate con arco"]);
  });
});
