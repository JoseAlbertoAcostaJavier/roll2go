import { describe, expect, it } from "vitest";
import { classHeader, entryBlock } from "@/lib/rules/catalog/catalogContextText";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ClassData } from "@/lib/rules/types";

// Cabecera de datos de una clase para el Asistente de Rol: el texto de la entrada se recorta y el modelo se equivocaba
// en cuántas habilidades elige o se olvidaba de rasgos de nivel 1 (banco de preguntas, 2026-11-29).
const rogue = {
  hitDie: 8,
  saves: ["dex", "int"],
  skills: { count: 4, from: ["acrobatics", "stealth", "sleight of hand"] },
  subclassLevel: 3,
  subclassTitle: "Arquetipo de pícaro",
  features: [
    { ref: { book: "b", key: "classfeature:sneak attack|rogue|xphb|1" }, level: 1 },
    { ref: { book: "b", key: "classfeature:expertise|rogue|xphb|1" }, level: 1 },
    { ref: { book: "b", key: "classfeature:cunning action|rogue|xphb|2" }, level: 2 },
  ],
} as unknown as ClassData;

describe("classHeader", () => {
  it("dado de golpe, salvaciones, habilidades, subclase y rasgos por nivel con su nombre en español", () => {
    const names = new Map([["classfeature:sneak attack|rogue|xphb|1", "Ataque furtivo"], ["classfeature:expertise|rogue|xphb|1", "Pericia"]]);
    const text = classHeader(rogue, names);
    expect(text).toContain("Dado de golpe: d8. Salvaciones con competencia: Destreza y Inteligencia.");
    expect(text).toContain("Habilidades al crearlo: elige 4 de: Acrobacias, Sigilo, Juego de manos.");
    expect(text).toContain("Puntos de golpe: a nivel 1, 8 + modificador de Constitución (el máximo del dado, sin tirar); en cada nivel siguiente, 1d8 o 5 + modificador de Constitución.");
    expect(text).toContain("Subclase (Arquetipo de pícaro): a nivel 3.");
    expect(text).toContain("Rasgos por nivel: 1: Ataque furtivo, Pericia; 2: Cunning action.");
  });

  it("«cualquiera» (bardo) da las 18 habilidades", () => {
    expect(classHeader({ ...rogue, skills: { count: 3, from: ["any"] } })).toMatch(/elige 3 de: (\p{L}[\p{L} ]*, ){17}\p{L}/u);
  });

  it("solo en las entradas de clase", () => {
    const entry = { name: "Rogue", nameEs: "Pícaro", bookName: "PHB", description: "Texto", data: rogue } as unknown as CatalogEntry;
    expect(entryBlock(entry, "class")).toContain("Habilidades al crearlo: elige 4");
    expect(entryBlock(entry, "feat")).not.toContain("Habilidades al crearlo");
  });
});
