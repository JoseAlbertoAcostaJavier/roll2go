import { describe, expect, it } from "vitest";
import { matchesTextSearch, searchScore } from "@/lib/rules/catalog/search";

describe("búsqueda general", () => {
  it.each([
    ["LARGA   espada", "Espada larga"],
    ["sanador utiles", "Útiles de sanador"],
    ["curacion de palabra", "Palabra de curación"],
    ["elfo-alto", "Alto elfo"],
    ["healer’s kit", "Healer's Kit"],
    ["espada +1", "Espada larga +1"],
  ])("encuentra %s sin depender del orden", (q, name) => {
    expect(matchesTextSearch(q, name)).toBe(true);
  });
  it("exige todas las palabras y admite ambos idiomas", () => {
    expect(matchesTextSearch("fire bola", "Bola de fuego", "Fireball")).toBe(true);
    expect(matchesTextSearch("fuego hielo", "Bola de fuego", "Fireball")).toBe(false);
    expect(matchesTextSearch("espada +2", "Espada larga +1")).toBe(false);
    expect(matchesTextSearch(".*", "Bola de fuego")).toBe(false);
    expect(matchesTextSearch("   ", "Bola de fuego")).toBe(true);
  });
  it("prioriza el nombre exacto frente a un prefijo o una coincidencia parcial", () => {
    expect(searchScore("escudo", "Escudo")).toBeLessThan(searchScore("escudo", "Escudo de fuego"));
    expect(searchScore("escudo", "Escudo de fuego")).toBeLessThan(searchScore("escudo", "Maestro de escudos"));
  });
});
