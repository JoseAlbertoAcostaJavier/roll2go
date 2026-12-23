import { describe, expect, test } from "vitest";
import { bookEdition, bookOrigin, groupBooks } from "@/lib/rules/catalog/bookGroups";
import type { BookOption } from "@/lib/rules/catalog/types";

const book = (id: string, key: string, name: string, license: BookOption["license"], attribution = ""): BookOption =>
  ({ id, key, name, license, attribution, systemId: "dnd-2024" });

const books = [
  book("1", "XDMG", "Guía del Dungeon Master 2024", "official"),
  book("2", "PHB", "Manual del Jugador 2014", "official"),
  book("3", "EFA", "Eberron: Forge of the Artificer", "official"),
  book("4", "BLOODHUNTER2024", "Blood Hunter", "official", "Matthew Mercer"),
  book("5", "SRD52", "SRD 5.2", "srd", "CC-BY-4.0"),
  book("6", "", "Mis reglas de la casa", "own"),
];

describe("bookGroups", () => {
  test("procedencia: oficiales, de terceros (con atribución), SRD y propios", () => {
    expect(books.map(bookOrigin)).toEqual(["official", "official", "official", "thirdParty", "srd", "own"]);
  });

  test("edición por la sigla; los libros propios no la declaran", () => {
    expect(books.map(bookEdition)).toEqual(["2024", "2014", "2024", "2024", "2014", null]);
  });

  test("un libro propio usa la edición que declara", () => {
    expect(bookEdition({ key: "", license: "own", edition: "2014" })).toBe("2014");
    expect(bookEdition({ key: "", license: "own", edition: "2024" })).toBe("2024");
    expect(bookEdition({ key: "", license: "own", edition: null })).toBeNull();
    expect(bookEdition({ key: "XPHB", license: "official" })).toBe("2024");
  });

  test("agrupa por procedencia, por nombre, sin grupos vacíos, y cuenta los marcados", () => {
    const { groups, selected } = groupBooks(books, ["3"]);
    expect(groups.map((g) => g.label)).toEqual(["Oficiales", "De terceros", "Reglas libres (SRD)", "Tus libros"]);
    expect(groups[0].books.map((b) => b.id)).toEqual(["3", "1", "2"]);
    expect(groups[0].picked).toBe(1);
    // Los marcados van arriba y también siguen en su grupo
    expect(selected.map((b) => b.id)).toEqual(["3"]);
  });

  test("la búsqueda filtra por nombre o sigla, sin tildes, y no esconde los marcados del resumen", () => {
    const byName = groupBooks(books, ["4"], "guia");
    expect(byName.groups.flatMap((g) => g.books.map((b) => b.id))).toEqual(["1"]);
    expect(byName.selected.map((b) => b.id)).toEqual(["4"]);
    expect(groupBooks(books, [], "phb").groups.flatMap((g) => g.books.map((b) => b.id))).toEqual(["2"]);
    expect(groupBooks(books, [], "nada").matches).toBe(0);
  });
});
