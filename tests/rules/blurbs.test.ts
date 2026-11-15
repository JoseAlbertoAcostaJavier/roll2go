import { describe, expect, it } from "vitest";
import { BLURB_LIMITS, blurbFor } from "@/lib/rules/catalog/blurbs";
import blurbs from "@/lib/rules/i18n/es-blurbs.json";
import names from "@/lib/rules/i18n/es.json";

const texts = blurbs as { species: Record<string, { card: string; intro?: string }>; classes: Record<string, { card: string; intro?: string }> };
const namesOf = (kind: string) => new Set(Object.keys(names).filter((k) => k.startsWith(`${kind}:`)).map((k) => k.slice(kind.length + 1, k.indexOf("|"))));

describe("textos propios de especies y clases", () => {
  it("se buscan por nombre inglés, sin distinguir mayúsculas", () => {
    expect(blurbFor("class", "Barbarian")?.intro).toBeTruthy();
    expect(blurbFor("species", "Sea Elf")?.card).toBeTruthy();
    expect(blurbFor("species", "zzz")).toBeNull();
  });

  it("cubren todas las especies y clases del Manual del Jugador 2024", () => {
    for (const n of namesOf("species")) expect(texts.species[n], n).toBeTruthy();
    for (const n of namesOf("class")) expect(texts.classes[n]?.intro, n).toBeTruthy();
  });

  it("caben en las tarjetas y están en español", () => {
    const all = [...Object.entries(texts.species), ...Object.entries(texts.classes)];
    for (const [key, b] of all) {
      expect(key, key).toBe(key.toLowerCase());
      expect(b.card.length, key).toBeGreaterThan(20);
      expect(b.card.length, key).toBeLessThanOrEqual(BLURB_LIMITS.card);
      expect((b.intro ?? "").length, key).toBeLessThanOrEqual(BLURB_LIMITS.intro);
      const text = ` ${b.card} ${b.intro ?? ""} `;
      expect(text, key).toMatch(/ (de|la|que|el|con|y) /);
      expect(text, key).not.toMatch(/ (the|and|of|with) /i);
    }
  });
});
