import { describe, expect, it } from "vitest";
import { backgroundLore, normalizeBackground } from "@/lib/rules/import/normalize";

describe("backgroundLore", () => {
  it("saca el texto de cada trasfondo, sin los envoltorios sin título, y resuelve los _copy", () => {
    const lore = backgroundLore([
      { name: "Acolyte", source: "XPHB", entries: ["You devoted yourself to service in a temple."] },
      { name: "Folk Hero", source: "PHB", entries: [{ type: "entries", entries: [{ type: "entries", entries: ["Born of the people."] }] }] },
      { name: "Folk Hero Copy", source: "BGDIA", _copy: { name: "Folk Hero", source: "PHB" } },
      { name: "Empty", source: "X", entries: [] },
    ]);
    expect(lore.get("background:acolyte|xphb")).toBe("You devoted yourself to service in a temple.");
    expect(lore.get("background:folk hero|phb")).toBe("Born of the people.");
    expect(lore.get("background:folk hero copy|bgdia")).toBe("Born of the people.");
    expect(lore.has("background:empty|x")).toBe(false);
  });

  it("la importación del trasfondo lleva su presentación aparte de las reglas", () => {
    const lore = new Map([["background:acolyte|xphb", "Lore."]]);
    const raw = { name: "Acolyte", source: "XPHB", entries: [], skillProficiencies: [{ insight: true }] };
    expect(normalizeBackground(raw, lore).lore).toBe("Lore.");
    expect(normalizeBackground(raw).lore).toBeUndefined();
  });
});
