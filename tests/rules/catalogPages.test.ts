import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { cardTraits, equipmentOptionText, featureSummary, groupByBook, multiclassText, lineagesOf, pickClassEntry, pickEntryById, pickSubclassEntry, splitSubclassIntro, traitNames } from "@/lib/rules/catalog/catalogPages";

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

describe("cardTraits", () => {
  it("hasta tres, los propios de la especie delante de los comunes", () => {
    expect(cardTraits(["Visión en la oscuridad", "Linaje élfico", "Sentidos agudos", "Ascendencia feérica", "Trance"]))
      .toEqual(["Sentidos agudos", "Ascendencia feérica", "Trance"]);
  });
  it("los comunes completan si faltan propios", () => {
    expect(cardTraits(["Darkvision", "Trance"])).toEqual(["Trance", "Darkvision"]);
  });
  it("sin los nombres demasiado largos para una etiqueta", () => {
    expect(cardTraits(["Resistencia a la magia de los gigantes", "Suerte"], 2)).toEqual(["Suerte"]);
  });
  it("sin rasgos, ninguna", () => {
    expect(cardTraits([])).toEqual([]);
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

describe("pickEntryById y pickSubclassEntry", () => {
  it("una especie por su id, con el mismo criterio de libro que las clases", () => {
    const elves = [entry("phb", "species:elf|phb", "Elf"), entry("xphb", "species:elf|xphb", "Elf")];
    expect(pickEntryById(elves, "species", "elf", null, ["xphb"])?.ref.book).toBe("xphb");
    expect(pickEntryById(elves, "species", "orc", null, [])).toBeNull();
  });
  it("la subclase de la clase pedida, aunque otra clase tenga una con el mismo nombre", () => {
    const sub = (book: string, key: string, parent: string) => ({ ...entry(book, key, "X"), parent: { book, key: parent } }) as CatalogEntry;
    const list = [sub("xphb", "subclass:champion|fighter|xphb", "class:fighter|xphb"), sub("hb", "subclass:champion|paladin|hb", "class:paladin|hb")];
    expect(pickSubclassEntry(list, "paladin", "champion", null, ["xphb"])?.ref.book).toBe("hb");
    expect(pickSubclassEntry(list, "fighter", "champion", "hb", ["xphb"])).toBeNull();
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

describe("lineagesOf", () => {
  const child = (key: string, parent: { book: string; key: string } | null) => ({ ref: { book: parent?.book ?? "b", key }, parent });
  it("los hijos de la especie en su libro; los de otra especie o de otro libro, no", () => {
    const elf = { ref: { book: "xphb", key: "species:elf|xphb" } };
    const list = [
      child("lineage:drow|xphb", { book: "xphb", key: "species:elf|xphb" }),
      child("lineage:x|otro", { book: "otro", key: "species:elf|xphb" }),
      child("lineage:hill|xphb", { book: "xphb", key: "species:dwarf|xphb" }),
      child("suelta", null),
    ];
    expect(lineagesOf(list, elf).map((l) => l.ref.key)).toEqual(["lineage:drow|xphb"]);
  });
  it("si el padre no dice su libro, cuenta el de la especie", () => {
    const elf = { ref: { book: "xphb", key: "species:elf|xphb" } };
    expect(lineagesOf([child("l", { book: "", key: "species:elf|xphb" })], elf)).toHaveLength(1);
  });
});

describe("splitSubclassIntro", () => {
  const f = (key: string, level: number) => ({ ref: { book: "b", key }, level });
  const names: Record<string, string[]> = { a: ["Champion", "Campeón"], b: ["Improved Critical", "Crítico mejorado"] };
  const nameOf = (x: { ref: { key: string } }) => names[x.ref.key] ?? [];
  it("el rasgo que se llama como la subclase es la presentación y sale del resto", () => {
    const { intro, rest } = splitSubclassIntro([f("a", 3), f("b", 3)], nameOf, ["Champion", "Campeón"]);
    expect(intro?.ref.key).toBe("a");
    expect(rest.map((r) => r.ref.key)).toEqual(["b"]);
  });
  it("sin un rasgo con su nombre, no hay presentación y quedan todos", () => {
    const { intro, rest } = splitSubclassIntro([f("b", 3)], nameOf, ["Champion"]);
    expect(intro).toBeNull();
    expect(rest).toHaveLength(1);
  });
});
