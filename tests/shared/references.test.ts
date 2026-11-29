import { describe, expect, it } from "vitest";
import { markReferences, splitReferences, stripRefTokens, type RefCandidate } from "@/lib/shared/references";

const cand = (name: string, names: string[], kind = "spell", href: string | null = null): RefCandidate =>
  ({ name, names, kind, book: "phb", key: `${kind}:${names[names.length - 1].toLowerCase()}|xphb`, href });

const fireball = cand("Bola de fuego", ["Bola de fuego", "Fireball"]);
const fire = cand("Fuego", ["Fuego"], "item");
const elf = cand("Elfo", ["Elfo", "Elf"], "species", "/systems/dnd-2024/species/elfo");

describe("stripRefTokens (AC-13)", () => {
  it("borra cualquier [[…]] que escriba el modelo", () => {
    expect(stripRefTokens("Usa [[ref:0|Bola de fuego]] o [[https://malo.example]] ya")).toBe("Usa o ya");
  });
});

describe("markReferences", () => {
  it("marca la primera aparición, sin tildes ni mayúsculas, y conserva el texto original", () => {
    const { text, refs } = markReferences("La **bola de fuego** quema. Otra bola de fuego más.", [fireball]);
    expect(text).toBe("La **[[ref:0|bola de fuego]]** quema. Otra bola de fuego más.");
    expect(refs).toEqual([{ name: "Bola de fuego", kind: "spell", book: "phb", key: "spell:fireball|xphb", href: null }]);
  });

  it("alias en inglés y plural (AC-17)", () => {
    expect(markReferences("Lanza Fireball", [fireball]).text).toBe("Lanza [[ref:0|Fireball]]");
    expect(markReferences("Los elfos ven en la oscuridad", [elf]).text).toBe("Los [[ref:0|elfos]] ven en la oscuridad");
  });

  it("el nombre más largo gana y no se solapan («Fuego» dentro de «Bola de fuego»)", () => {
    const { text, refs } = markReferences("Bola de fuego hace daño de fuego", [fire, fireball]);
    expect(text).toBe("[[ref:0|Bola de fuego]] hace daño de [[ref:1|fuego]]");
    expect(refs.map((r) => r.name)).toEqual(["Bola de fuego", "Fuego"]);
  });

  it("solo palabras completas y como mucho `max`", () => {
    expect(markReferences("Elfoscuro no es un elfo", [elf]).text).toBe("Elfoscuro no es un [[ref:0|elfo]]");
    expect(markReferences("Elfo y Bola de fuego", [elf, fireball], 1).refs).toHaveLength(1);
  });

  it("sin candidatos no toca el texto: una referencia inventada no se enlaza (AC-13)", () => {
    expect(markReferences("Conjuro Rayo de Mordenkainen", [])).toEqual({ text: "Conjuro Rayo de Mordenkainen", refs: [] });
  });
});

describe("splitReferences", () => {
  it("parte el texto y deja como texto las marcas sin referencia", () => {
    expect(splitReferences("A [[ref:0|Elfo]] y [[ref:7|Falso]].", 1)).toEqual([
      { text: "A " },
      { text: "Elfo", ref: 0 },
      { text: " y Falso." },
    ]);
  });
});

describe("markReferences con caracteres de dos unidades", () => {
  it("un emoji antes del nombre no desplaza la marca", () => {
    expect(markReferences("🔥 Bola de fuego hace 8d6", [fireball]).text).toBe("🔥 [[ref:0|Bola de fuego]] hace 8d6");
    expect(markReferences("🔥🎲 Lanza fireball", [fireball]).text).toBe("🔥🎲 Lanza [[ref:0|fireball]]");
  });
});
