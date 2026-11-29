import { describe, expect, it } from "vitest";
import { keywords, pickRelevant, relevance } from "@/lib/utils/relevance";

describe("relevance", () => {
  it("palabras con significado, sin tildes ni vacías", () => {
    expect(keywords("¿Qué pasó con el Dragón en la cripta?")).toEqual(["paso", "dragon", "cripta"]);
  });

  it("cuenta las palabras de la pregunta que aparecen (también como comienzo de palabra)", () => {
    expect(relevance("Los dragones de la cripta", ["dragon", "cripta", "posadero"])).toBe(2);
  });

  it("deja siempre los primeros, luego los pertinentes, sin pasarse del tope y en su orden", () => {
    const items = ["sesión 5: viaje", "nota: compras", "sesión 2: el dragón", "nota: el dragón dormido"];
    expect(pickRelevant(items, (t) => t, "¿y el dragón?", 60, 1)).toEqual(["sesión 5: viaje", "sesión 2: el dragón", "nota: el dragón dormido"]);
    expect(pickRelevant(items, (t) => t, "", 30)).toEqual(["sesión 5: viaje", "nota: compras"]);
  });
});
