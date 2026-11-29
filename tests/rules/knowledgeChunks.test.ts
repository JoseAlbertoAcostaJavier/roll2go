import { describe, expect, it } from "vitest";
import { chunkHeader, entryChunks, splitText } from "@/lib/rules/knowledge/chunks";

describe("splitText", () => {
  it("un texto corto es un solo trozo; uno vacío, ninguno", () => {
    expect(splitText("Hola.")).toEqual(["Hola."]);
    expect(splitText("  \n ")).toEqual([]);
  });

  it("parte por párrafos sin pasarse del máximo y repite el final del anterior", () => {
    const para = (n: number) => `Párrafo ${n} ${"palabra ".repeat(20).trim()}.`;
    const text = [1, 2, 3, 4, 5, 6].map(para).join("\n\n");
    const chunks = splitText(text, 400, 60);
    expect(chunks.length).toBeGreaterThan(1);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(400 + 60);
    // El segundo empieza con palabras del final del primero (solapamiento)
    const lastWords = chunks[0].split(" ").slice(-3).join(" ");
    expect(chunks[1]).toContain(lastWords.split(" ").at(-1)!);
    // No se pierde ningún párrafo
    for (const n of [1, 2, 3, 4, 5, 6]) expect(chunks.join(" ")).toContain(`Párrafo ${n}`);
  });

  it("un párrafo enorme se corta por frases", () => {
    const text = Array.from({ length: 30 }, (_, i) => `Frase número ${i} con algo de texto.`).join(" ");
    const chunks = splitText(text, 200, 0);
    expect(chunks.length).toBeGreaterThan(3);
    expect(chunks.every((c) => c.length <= 200)).toBe(true);
  });
});

describe("entryChunks", () => {
  const spell = { kind: "spell" as const, name: "Fireball", nameEs: "Bola de fuego", bookName: "Manual del Jugador 2024", description: "[b]Boom[/b]", descriptionEs: "Una [b]explosión[/b]." };

  it("lleva la cabecera con el nombre en los dos idiomas y el libro, y quita el BBCode", () => {
    expect(chunkHeader(spell)).toBe("Conjuro: Bola de fuego (Fireball) — Manual del Jugador 2024");
    expect(entryChunks(spell)).toEqual(["Conjuro: Bola de fuego (Fireball) — Manual del Jugador 2024\nUna explosión."]);
  });

  it("usa el inglés si no hay traducción, y la cabecera sola si no hay texto", () => {
    expect(entryChunks({ ...spell, descriptionEs: "", nameEs: null })[0]).toBe("Conjuro: Fireball — Manual del Jugador 2024\nBoom");
    expect(entryChunks({ ...spell, description: "", descriptionEs: "" })).toEqual(["Conjuro: Bola de fuego (Fireball) — Manual del Jugador 2024"]);
  });
});

describe("chunkHeader con clase y nivel", () => {
  it("los rasgos dicen de qué clase son y a qué nivel se obtienen", () => {
    expect(chunkHeader({ kind: "classFeature", name: "Extra Attack", nameEs: "Ataque adicional", bookName: "Manual del Jugador 2024", parentName: "Guerrero (Fighter)", level: 5 }))
      .toBe("Rasgo de clase de Guerrero (Fighter), nivel 5: Ataque adicional (Extra Attack) — Manual del Jugador 2024");
    expect(chunkHeader({ kind: "lineage", name: "Black", nameEs: null, bookName: "M", parentName: "Dracónido (Dragonborn)" }))
      .toBe("Linaje de Dracónido (Dragonborn): Black — M");
  });
});
