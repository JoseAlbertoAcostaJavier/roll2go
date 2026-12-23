import { describe, expect, it } from "vitest";
import { bookSlug, bookType, contentsLine, filterBooks, sampleNames, type BookSummary } from "@/lib/rules/catalog/bookCatalog";

const book = (id: string, name: string, counts: BookSummary["counts"], extra: Partial<BookSummary> = {}): BookSummary => ({
  id, key: id.toUpperCase(), systemId: "dnd-2024", name, license: "official", attribution: "", description: "", visibility: "public",
  author: null, counts, imageUrl: null, archived: false, imported: false, ...extra,
});

describe("Libros de reglas", () => {
  it("resume lo que trae un libro, en orden y en singular o plural", () => {
    expect(contentsLine({ spell: 391, class: 12, item: 1, classFeature: 283 })).toBe("12 clases · 391 conjuros · 1 objeto");
    expect(contentsLine({ spell: 2, class: 1, item: 1 }, 2)).toBe("1 clase · 2 conjuros…");
    expect(contentsLine({ nameTable: 8 })).toBe("");
  });

  it("da unos pocos nombres de ejemplo", () => {
    expect(sampleNames(["Bardo"])).toBe("Bardo");
    expect(sampleNames(["Bardo", "Mago"])).toBe("Bardo y Mago");
    expect(sampleNames(["A", "B", "C", "D", "E", "F"])).toBe("como B, D, F, entre otros");
  });

  const books = [
    book("xge", "Guía de Xanathar", { spell: 79 }),
    book("xphb", "Manual del Jugador 2024", { class: 12 }),
    book("tal", "Tal'Dorei", { monster: 50 }, { attribution: "Darrington Press" }),
    book("own", "Mi libro", {}, { license: "own", key: "", visibility: "private", author: { id: "u1", name: "Ana", username: "ana" } }),
    book("names", "Tablas", { nameTable: 1 }),
  ];
  const ids = (f: Parameters<typeof filterBooks>[2], user: string | null = "u1") => filterBooks(books, ["xphb"], f, user).map((b) => b.id);

  it("distingue Reglas básicas, oficial, de terceros y casero", () => {
    expect(books.map((b) => bookType(b, ["xphb"]))).toEqual(["official", "basic", "thirdParty", "homebrew", "official"]);
  });

  it("filtra por tipo, por «creados por mí» y por nombre, con las Reglas básicas primero y sin libros de apoyo", () => {
    expect(ids({ q: "", type: "" })).toEqual(["xphb", "xge", "own", "tal"]);
    expect(ids({ q: "", type: "homebrew" })).toEqual(["own"]);
    expect(ids({ q: "", type: "mine" })).toEqual(["own"]);
    expect(ids({ q: "", type: "mine" }, null)).toEqual([]);
    expect(ids({ q: "xanathar", type: "" })).toEqual(["xge"]);
  });

  it("uno propio vacío o archivado: el vacío sale siempre a su autor; el archivado, solo en «Creados por mí»", () => {
    const by = (id: string) => ({ license: "own" as const, key: "", author: { id, name: id, username: id } });
    const mine = [
      book("vacio", "A", {}, by("u1")), book("archivado", "B", { spell: 1 }, { ...by("u1"), archived: true }),
      book("ajeno-vacio", "C", {}, by("u2")), book("ajeno", "D", { spell: 1 }, by("u2")),
    ];
    const shown = (type: "" | "mine" | "homebrew") => filterBooks(mine, [], { q: "", type }, "u1").map((b) => b.id);
    expect(shown("")).toEqual(["vacio", "ajeno"]);
    expect(shown("homebrew")).toEqual(["vacio", "ajeno"]);
    expect(shown("mine")).toEqual(["vacio", "archivado"]);
  });

  it("la dirección es la sigla o, sin ella, el id", () => {
    expect(bookSlug({ id: "1", key: "XPHB" })).toBe("xphb");
    expect(bookSlug({ id: "abc", key: "" })).toBe("abc");
  });
});
