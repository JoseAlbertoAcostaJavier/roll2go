import { describe, expect, it } from "vitest";
import { activatedBookIds, booksForEdition2024, type BookInfo } from "@/lib/rules/catalog/editionBooks";

const info: BookInfo[] = [
  { id: "xphb", key: "XPHB", license: "official" },
  { id: "efa", key: "EFA", license: "official" },
  { id: "phb", key: "PHB", license: "official" },
  { id: "xge", key: "XGE", license: "official" },
  { id: "mio", key: "MIO", license: "own" },
];
const usable = ["xphb", "efa", "phb", "xge", "mio"];

describe("activatedBookIds", () => {
  it("los permitidos (si hay límite), los que comparte el director y los de los personajes", () => {
    expect(activatedBookIds({ restrictBooks: true, allowedBooks: ["a"], sharedBooks: ["dm"] }, [{ books: ["p"] }, {}])).toEqual(["a", "dm", "p"]);
    expect(activatedBookIds({ restrictBooks: false, allowedBooks: ["a"], sharedBooks: ["dm"] }, [])).toEqual(["dm"]);
    expect(activatedBookIds(null, [])).toEqual([]);
  });
});

describe("booksForEdition2024", () => {
  it("sin nada activado: solo los de 2024 y los propios", () => {
    expect(booksForEdition2024(usable, info, [])).toEqual(["xphb", "efa", "mio"]);
  });

  it("un libro anterior activado en la campaña o en un personaje vuelve a entrar", () => {
    expect(booksForEdition2024(usable, info, ["xge"])).toEqual(["xphb", "efa", "xge", "mio"]);
  });

  it("un libro propio de 2014 solo entra si está activado", () => {
    const own: BookInfo[] = [{ id: "viejo", key: "", license: "own", edition: "2014" }, { id: "nuevo", key: "", license: "own", edition: "2024" }];
    expect(booksForEdition2024(["viejo", "nuevo"], own, [])).toEqual(["nuevo"]);
    expect(booksForEdition2024(["viejo", "nuevo"], own, ["viejo"])).toEqual(["viejo", "nuevo"]);
  });

  it("nunca añade libros que el usuario no puede usar", () => {
    expect(booksForEdition2024(["xphb"], info, ["phb"])).toEqual(["xphb"]);
  });
});
