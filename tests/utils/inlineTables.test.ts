import { describe, expect, it } from "vitest";
import { splitInlineTables } from "@/lib/utils/inlineTables";

// Tablas en línea de las descripciones traducidas (auditoría UI/UX 30-11, COMP-03)
describe("splitInlineTables", () => {
  const elf = [
    "[b]Linaje élfico.[/b] Elige un linaje de la tabla.",
    "",
    "[b]Linajes élficos[/b]",
    "[b]Linaje · Nivel 1 · Nivel 3 · Nivel 5[/b]",
    "Alto elfo · Conoces el truco prestidigitación. · Detectar magia · Paso brumoso",
    "Drow · Tu visión en la oscuridad aumenta. · Fuego feérico · Oscuridad",
    "",
    "[b]Trance.[/b] No necesitas dormir.",
  ].join("\n");

  it("separa la tabla del texto de alrededor", () => {
    const parts = splitInlineTables(elf);
    expect(parts.map((p) => p.type)).toEqual(["text", "table", "text"]);
    const table = parts[1].type === "table" ? parts[1].table : null;
    expect(table?.head).toEqual(["Linaje", "Nivel 1", "Nivel 3", "Nivel 5"]);
    expect(table?.rows).toHaveLength(2);
    expect(table?.rows[1]).toEqual(["Drow", "Tu visión en la oscuridad aumenta.", "Fuego feérico", "Oscuridad"]);
    expect(parts[0].type === "text" && parts[0].text.endsWith("[b]Linajes élficos[/b]")).toBe(true);
  });

  it("una cabecera sin filas que encajen no es una tabla", () => {
    const src = "[b]Linaje · Nivel 1[/b]\nTexto normal sin separadores.";
    expect(splitInlineTables(src)).toEqual([{ type: "text", text: src }]);
  });

  it("la tabla termina en la primera fila con otro número de columnas", () => {
    const parts = splitInlineTables("[b]A · B[/b]\n1 · 2\n3 · 4 · 5");
    expect(parts[0]).toEqual({ type: "table", table: { head: ["A", "B"], rows: [["1", "2"]] } });
    expect(parts[1]).toEqual({ type: "text", text: "3 · 4 · 5" });
  });

  it("texto sin tablas, tal cual", () => {
    expect(splitInlineTables("Hola · mundo")).toEqual([{ type: "text", text: "Hola · mundo" }]);
  });
});
