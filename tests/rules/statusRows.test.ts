import { describe, expect, it } from "vitest";
import { statusRows } from "@/lib/rules/catalog/statusRows";
import { STATUS_EFFECTS } from "@/lib/rules/dnd2024/catalog/statusEffects";
import type { CatalogEntry } from "@/lib/rules/catalog/types";

const entry = (key: string, name: string, nameEs: string | null, data: unknown) =>
  ({ ref: { book: "b", key }, name, nameEs, bookName: "Libro", srd52: true, data, description: "Text.", descriptionEs: nameEs ? "Texto." : "" }) as unknown as CatalogEntry;

describe("statusRows", () => {
  const rows = statusRows([
    entry("condition:invisible|xphb", "Invisible", "Invisible", { type: "condition" }),
    entry("condition:exhaustion|xphb", "Exhaustion", "Cansancio", { type: "condition" }),
    entry("condition:filth fever|phb", "Filth Fever", null, { type: "disease" }),
  ], [
    entry("classFeature:rage|barbarian|xphb|1", "Rage", "Furia", null),
    entry("spell:bless|xphb", "Bless", "Bendición", { school: "E" }),
  ]);

  it("junta estados, enfermedades, rasgos y conjuros por nombre, cada uno con su efecto", () => {
    expect(rows.map((r) => [r.name, r.type, r.tone])).toEqual([
      ["Bárbaro: Furia", "Rasgo", "advantage"],
      ["Bendición", "Conjuro", "advantage"],
      ["Cansancio", "Estado", "disadvantage"],
      ["Filth Fever", "Enfermedad", "disadvantage"],
      ["Invisible", "Estado", "advantage"],
    ]);
  });

  it("Cansancio también se encuentra con el nombre de la ficha", () => {
    expect(rows.find((r) => r.name === "Cansancio")?.aliases).toEqual(["Exhaustion", "Agotamiento"]);
  });

  it("la lista de efectos no repite claves", () => {
    expect(new Set(STATUS_EFFECTS.map((s) => s.key)).size).toBe(STATUS_EFFECTS.length);
  });
});
