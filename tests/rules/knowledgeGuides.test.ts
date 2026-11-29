import { describe, expect, it } from "vitest";
import { guideChunks, markdownToText, parseGuide } from "@/lib/rules/knowledge/guides";

describe("parseGuide", () => {
  it("lee título y libro de la cabecera, en mayúsculas", () => {
    const g = parseGuide("guias/bardo.md", "---\ntitle: \"Bardo 2024\"\nbook: phb\n---\nTexto.\n");
    expect(g).toEqual({ path: "guias/bardo.md", title: "Bardo 2024", book: "PHB", body: "Texto." });
  });

  it("sin cabecera: título del archivo y libro XPHB; con CRLF y BOM también", () => {
    expect(parseGuide("a/notas-rapidas.md", "\uFEFFHola\r\n")).toEqual({ path: "a/notas-rapidas.md", title: "notas-rapidas", book: "XPHB", body: "Hola" });
  });

  it("una guía sin cuerpo no se indexa", () => {
    expect(parseGuide("x.md", "---\ntitle: Vacía\n---\n   \n")).toBeNull();
  });
});

describe("markdownToText y guideChunks", () => {
  it("quita títulos, énfasis y código, y deja los enlaces con su dirección", () => {
    expect(markdownToText("## Título\n**Negrita** y *cursiva* con `código`.\n* uno\n[web](https://x.test)")).toBe(
      "Título\nNegrita y cursiva con código.\n- uno\nweb (https://x.test)",
    );
  });

  it("cada fragmento lleva la cabecera de la guía", () => {
    const g = parseGuide("g.md", "---\ntitle: Mi guía\n---\nUna idea.")!;
    expect(guideChunks(g)).toEqual(["Guía: Mi guía — Roll2Go\nUna idea."]);
  });
});

describe("fórmulas y citas", () => {
  it("pasa LaTeX a texto y quita las marcas de cita y las líneas ---", () => {
    const md = String.raw`Tras $1\text{d}4$ horas.

$$CD = 8 + \text{modificador de Fuerza} + \text{BC}$$

---
> **Nota:** solo una vez.
* 4d6 ($\times 6$)`;
    expect(markdownToText(md)).toBe(
      "Tras 1d4 horas.\n\nCD = 8 + modificador de Fuerza + BC\n\nNota: solo una vez.\n- 4d6 (× 6)",
    );
  });
});

describe("guideChunks por apartados", () => {
  it("cada pregunta va en su fragmento, con la ruta de títulos en la cabecera", () => {
    const g = parseGuide("faq.md", "---\ntitle: FAQ\n---\nIntro.\n\n## Combate\n\n### ¿Cómo estabilizo?\nCon **Ayudar**.\n\n### ¿Dos armas?\nCon armas Ligeras.\n\n## Magia\nTexto de magia.")!;
    expect(guideChunks(g)).toEqual([
      "Guía: FAQ — Roll2Go\nIntro.",
      "Guía: FAQ › Combate › ¿Cómo estabilizo? — Roll2Go\nCon Ayudar.",
      "Guía: FAQ › Combate › ¿Dos armas? — Roll2Go\nCon armas Ligeras.",
      "Guía: FAQ › Magia — Roll2Go\nTexto de magia.",
    ]);
  });
});
