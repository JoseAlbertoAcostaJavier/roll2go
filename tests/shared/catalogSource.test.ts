import { describe, expect, it } from "vitest";
import { catalogSource } from "@/app/components/characters/hooks/useCatalogEntries";
import { ACCESS_LABEL } from "@/lib/shared/bookAccess";

describe("catalogSource", () => {
  it("al rehacer un personaje se busca en sus libros, aunque ya no esté en la campaña; al crearlo, en los de la campaña", () => {
    expect(catalogSource({ characterId: "p1" }, null)).toEqual({ characterId: "p1" });
    expect(catalogSource({ characterId: "p1" }, "c1")).toEqual({ characterId: "p1" });
    expect(catalogSource(undefined, "c1")).toEqual({ campaignId: "c1" });
    expect(catalogSource(undefined, null)).toEqual({ campaignId: null });
  });
});

describe("ACCESS_LABEL", () => {
  it("los accesos que salen en listas avisan de que el libro vacío no se enseña", () => {
    for (const access of ["friends", "public"] as const) expect(ACCESS_LABEL[access].hint).toContain("cuando tenga contenido");
  });
});
