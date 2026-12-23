import { describe, expect, it } from "vitest";
import { pickBooks } from "@/lib/rules/catalog/pickBooks";

describe("pickBooks", () => {
  it("las reglas básicas siempre están, aunque la campaña o el personaje las dejen fuera", () => {
    const visible = ["a", "b", "core"];
    expect(pickBooks({ visible, campaign: { restrictBooks: true, allowedBooks: ["a"] }, chosen: [], core: ["core"] })).toEqual(["a", "core"]);
    expect(pickBooks({ visible, campaign: { restrictBooks: true, allowedBooks: [] }, chosen: [], core: ["core"] })).toEqual(["core"]);
    expect(pickBooks({ visible, campaign: null, chosen: ["b"], core: ["core"] })).toEqual(["b", "core"]);
    expect(pickBooks({ visible, campaign: null, chosen: [], core: ["core"] })).toEqual(visible);
  });

  it("los libros que comparte el director están siempre, aunque haya límite y filtro", () => {
    const visible = ["core", "a", "b"];
    const campaign = { restrictBooks: true, allowedBooks: ["a"] };
    expect(pickBooks({ visible, core: ["core"], shared: ["dm"], campaign, chosen: ["a"] })).toEqual(["core", "a", "dm"]);
    expect(pickBooks({ visible, core: ["core"], shared: ["dm"], campaign, chosen: ["dm"] })).toEqual(["core", "dm"]);
    // Para el director, el suyo ya es visible: no se repite
    expect(pickBooks({ visible: ["core", "dm"], core: ["core"], shared: ["dm"], campaign: null, chosen: [] })).toEqual(["core", "dm"]);
  });

  const visible = ["a", "b", "c"];

  it("en una campaña que restringe, chosen elige entre los permitidos (y las reglas básicas van siempre)", () => {
    const campaign = { restrictBooks: true, allowedBooks: ["a", "b"] };
    expect(pickBooks({ visible: ["a", "b", "core"], campaign, chosen: ["core"], core: ["core"] })).toEqual(["core"]);
    expect(pickBooks({ visible: ["a", "b", "core"], campaign, chosen: ["b", "core"], core: ["core"] })).toEqual(["b", "core"]);
  });

  it("una campaña que restringe ignora chosen aunque traiga libros ajenos", () => {
    const campaign = { restrictBooks: true, allowedBooks: ["a", "x"] };
    expect(pickBooks({ visible, campaign, chosen: ["b", "y"] })).toEqual(["a"]);
  });

  it("chosen con un id que no está en visible no lo añade", () => {
    expect(pickBooks({ visible, campaign: null, chosen: ["b", "ajeno"] })).toEqual(["b"]);
  });

  it("chosen sin ningún libro visible se ignora", () => {
    expect(pickBooks({ visible, campaign: null, chosen: ["ajeno", "otro"] })).toEqual(visible);
  });

  it("sin campaña ni chosen devuelve visible", () => {
    expect(pickBooks({ visible, campaign: null, chosen: [] })).toEqual(visible);
  });

  it("una campaña que no restringe deja elegir con chosen", () => {
    const campaign = { restrictBooks: false, allowedBooks: ["a"] };
    expect(pickBooks({ visible, campaign, chosen: ["c"] })).toEqual(["c"]);
  });
});
