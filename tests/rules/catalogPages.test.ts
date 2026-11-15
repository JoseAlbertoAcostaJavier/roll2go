import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { equipmentOptionText, featureSummary, groupByBook, multiclassText, pickClassEntry, traitNames } from "@/lib/rules/catalog/catalogPages";

const entry = (book: string, key: string, name: string, nameEs: string | null = null) =>
  ({ ref: { book, key }, name, nameEs, bookName: `Libro ${book}` }) as unknown as CatalogEntry;

describe("groupByBook", () => {
  const list = [
    entry("a", "species:orc|a", "Orc", "Orco"),
    entry("core", "species:elf|core", "Elf", "Elfo"),
    entry("a", "species:dwarf|a", "Dwarf", "Enano"),
    entry("ajeno", "species:x|ajeno", "X"),
  ];
  it("un grupo por libro con entradas, las reglas básicas primero; los libros ajenos se descartan", () => {
    const groups = groupByBook(list, ["a", "core", "b"], ["core"]);
    expect(groups.map((g) => g.bookId)).toEqual(["core", "a"]);
    expect(groups[1].bookName).toBe("Libro a");
  });
  it("cada grupo, por nombre en español", () => {
    expect(groupByBook(list, ["a"], []).at(0)?.entries.map((e) => e.nameEs)).toEqual(["Enano", "Orco"]);
  });
});

describe("traitNames", () => {
  it("los títulos en negrita al principio de cada párrafo, sin las tablas", () => {
    const text = "[b]Visión en la oscuridad.[/b] Ves…\n\n[b]Trance.[/b] No necesitas…\n\n[b]Linajes élficos[/b]\n[b]Linaje · Nivel 1[/b]\n\n[b]Trance.[/b] Repetido.";
    expect(traitNames(text)).toEqual(["Visión en la oscuridad", "Trance"]);
  });
  it("sin las opciones de linaje: las que llevan paréntesis o empiezan por el nombre de la especie", () => {
    const text = "[b]Linaje gnomo.[/b] Elige:\n\n[b]Gnomo de las rocas.[/b] Conoces…\n\n[b]Abrasión del fuego (gigante de fuego).[/b] Cuando…\n\n[b]Visión en la oscuridad.[/b] Ves…";
    expect(traitNames(text, "Gnomo")).toEqual(["Linaje gnomo", "Visión en la oscuridad"]);
  });
  it("sin texto, ninguno", () => {
    expect(traitNames("")).toEqual([]);
  });
});

describe("textos del detalle de clase", () => {
  const names: Record<string, string> = { "item:greataxe|xphb": "Hacha a dos manos", "item:handaxe|xphb": "Hacha de mano" };
  const ref = (key: string) => ({ book: "b", key });
  it("cada opción de equipo inicial en una línea, con cantidades y monedas en po", () => {
    const packs = [{ ref: ref("item:greataxe|xphb") }, { ref: ref("item:handaxe|xphb"), quantity: 4 }, { value: 1500 }, { choose: { kinds: ["artisan" as const], label: "unas herramientas de artesano" } }];
    expect(equipmentOptionText(packs, (r) => names[r.key] ?? "?")).toBe("Hacha a dos manos, 4 × Hacha de mano, 15 po y unas herramientas de artesano");
    expect(equipmentOptionText([{ value: 7500 }], () => "")).toBe("75 po");
    expect(equipmentOptionText([{ displayName: "Un libro de oraciones" }], () => "")).toBe("Un libro de oraciones");
  });
  it("el requisito de multiclase, con «y» u «o»", () => {
    const n = { str: "Fuerza", dex: "Destreza", con: "Constitución", int: "Inteligencia", wis: "Sabiduría", cha: "Carisma" };
    expect(multiclassText({ abilities: ["str"], any: false }, n)).toBe("Fuerza 13");
    expect(multiclassText({ abilities: ["str", "dex"], any: true }, n)).toBe("Fuerza 13 o Destreza 13");
    expect(multiclassText({ abilities: ["dex", "wis"], any: false }, n)).toBe("Destreza 13 y Sabiduría 13");
    expect(multiclassText({ abilities: [], any: false }, n)).toBe("—");
  });
});

describe("featureSummary", () => {
  it("la primera frase del texto, sin BBCode", () => {
    expect(featureSummary("[b]Furia.[/b] Puedes imbuirte de un poder [i]primigenio[/i]. Otra frase.")).toBe("Furia. Puedes imbuirte de un poder primigenio.");
  });
  it("recorta las largas con puntos suspensivos", () => {
    const s = featureSummary(`${"palabra ".repeat(60)}fin.`);
    expect(s.length).toBeLessThanOrEqual(181);
    expect(s.endsWith("…")).toBe(true);
  });
  it("sin texto, vacío", () => {
    expect(featureSummary("")).toBe("");
  });
});

describe("pickClassEntry", () => {
  const phb = entry("phb", "class:barbarian|phb", "Barbarian");
  const xphb = entry("xphb", "class:barbarian|xphb", "Barbarian");
  it("sin libro pedido, la de las reglas básicas", () => {
    expect(pickClassEntry([phb, xphb], "barbarian", null, ["xphb"])?.ref.book).toBe("xphb");
  });
  it("con libro, la de ese libro", () => {
    expect(pickClassEntry([phb, xphb], "barbarian", "phb", ["xphb"])?.ref.book).toBe("phb");
  });
  it("sin reglas básicas, la primera; si no existe, null", () => {
    expect(pickClassEntry([phb], "barbarian", null, ["xphb"])?.ref.book).toBe("phb");
    expect(pickClassEntry([phb], "wizard", null, [])).toBeNull();
    expect(pickClassEntry([phb], "barbarian", "otro", [])).toBeNull();
  });
});
