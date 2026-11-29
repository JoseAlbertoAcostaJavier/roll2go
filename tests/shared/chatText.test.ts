import { describe, expect, it } from "vitest";
import { parseChatText, parseInline } from "@/lib/shared/chatText";

describe("parseInline", () => {
  it("separa la negrita y deja un ** sin cerrar como texto", () => {
    expect(parseInline("Las más fáciles: **Bárbaro** y **Guerrero**.")).toEqual([
      { text: "Las más fáciles: ", bold: false },
      { text: "Bárbaro", bold: true },
      { text: " y ", bold: false },
      { text: "Guerrero", bold: true },
      { text: ".", bold: false },
    ]);
    expect(parseInline("2 ** 3")).toEqual([{ text: "2 ** 3", bold: false }]);
  });
});

describe("parseChatText", () => {
  it("párrafos separados por una línea en blanco", () => {
    expect(parseChatText("Uno.\n\nDos.").map((b) => b.type)).toEqual(["p", "p"]);
  });

  it("una lista pegada al párrafo se separa, y la numerada es otra lista", () => {
    const blocks = parseChatText("Tienes tres opciones:\n- Conjunto estándar\n- Compra de puntos\n1. Primero\n2. Segundo");
    expect(blocks.map((b) => b.type)).toEqual(["p", "ul", "ol"]);
    expect(blocks[1]).toEqual({ type: "ul", items: [[{ text: "Conjunto estándar", bold: false }], [{ text: "Compra de puntos", bold: false }]] });
  });

  it("los saltos de línea simples dentro de un párrafo se conservan como líneas", () => {
    expect(parseChatText("Línea uno\nLínea dos")).toEqual([{ type: "p", lines: [[{ text: "Línea uno", bold: false }], [{ text: "Línea dos", bold: false }]] }]);
  });
});
