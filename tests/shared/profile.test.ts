import { describe, expect, it } from "vitest";
import {
  DEFAULT_PRIVACY, bannerSeed, canSee, experienceOf, experienceText, playingSinceOf, previewOf, privacyOf, stablePick,
} from "@/lib/shared/profile";

describe("canSee", () => {
  it("uno mismo lo ve todo; los amigos, lo de todos y lo de amigos; el resto, solo lo de todos", () => {
    expect(canSee("nobody", "self")).toBe(true);
    expect(canSee("friends", "friend")).toBe(true);
    expect(canSee("nobody", "friend")).toBe(false);
    expect(canSee("everyone", "other")).toBe(true);
    expect(canSee("friends", "other")).toBe(false);
  });
});

describe("privacyOf", () => {
  it("rellena lo que falta o no es válido con los valores por defecto", () => {
    expect(privacyOf(undefined)).toEqual(DEFAULT_PRIVACY);
    expect(privacyOf({ characters: "everyone", friends: "todos", location: "nobody" })).toEqual({
      characters: "everyone", friends: DEFAULT_PRIVACY.friends, location: "nobody",
    });
  });
});

describe("juego desde", () => {
  const now = new Date("2026-11-15");
  it("acepta un año entre 1974 y el actual (también como texto)", () => {
    expect(playingSinceOf("2015", now)).toBe(2015);
    expect(playingSinceOf(1974, now)).toBe(1974);
    expect(playingSinceOf(1973, now)).toBeNull();
    expect(playingSinceOf(2027, now)).toBeNull();
    expect(playingSinceOf("", now)).toBeNull();
    expect(playingSinceOf(2015.5, now)).toBeNull();
  });

  it("explica cuánto lleva jugando", () => {
    expect(experienceText(2015, now)).toBe("Juega desde 2015 · 11 años");
    expect(experienceText(2025, now)).toBe("Juega desde 2025 · 1 año");
    expect(experienceText(2026, now)).toBe("Empezó a jugar este año");
  });
});

describe("bannerOf", () => {
  it("acepta rotar, ninguna o un id de personaje; lo demás vale rotar", async () => {
    const { bannerOf } = await import("@/lib/shared/profile");
    expect(bannerOf("none")).toBe("none");
    expect(bannerOf("rotate")).toBe("rotate");
    expect(bannerOf("6adb02ef2fc06b6407554d06")).toBe("6adb02ef2fc06b6407554d06");
    expect(bannerOf("../hack")).toBe("rotate");
    expect(bannerOf(undefined)).toBe("rotate");
    expect(bannerOf("custom")).toBe("custom");
  });
});

describe("encuadre de la portada", () => {
  it("acota posición (0–100) y zoom (1–3) y usa el valor por defecto en lo que falte", async () => {
    const { bannerFocusOf, DEFAULT_BANNER_FOCUS } = await import("@/lib/shared/profile");
    expect(bannerFocusOf(undefined)).toEqual(DEFAULT_BANNER_FOCUS);
    expect(bannerFocusOf({ x: -5, y: 140, zoom: 9 })).toEqual({ x: 0, y: 100, zoom: 3 });
    expect(bannerFocusOf({ x: "33.6", y: "nope", zoom: 1.234 })).toEqual({ x: 34, y: DEFAULT_BANNER_FOCUS.y, zoom: 1.23 });
  });

  it("se aplica con object-position y escala desde el mismo punto", async () => {
    const { bannerImageStyle } = await import("@/lib/shared/profile");
    expect(bannerImageStyle({ x: 10, y: 80, zoom: 1 })).toEqual({ objectPosition: "10% 80%", transformOrigin: "10% 80%", transform: undefined });
    expect(bannerImageStyle({ x: 10, y: 80, zoom: 1.5 }).transform).toBe("scale(1.5)");
  });
});

describe("experiencia, portada y vista previa", () => {
  const now = new Date("2026-06-01");
  it("los años jugando como dato principal y el año como secundario", () => {
    expect(experienceOf(2016, now)).toEqual({ main: "10 años jugando al rol", detail: "Desde 2016" });
    expect(experienceOf(2025, now)).toEqual({ main: "1 año jugando al rol", detail: "Desde 2025" });
    expect(experienceOf(2026, now).main).toBe("Empezó a jugar este año");
  });

  it("la semilla de la portada cambia por visitante y por día, no por hora", () => {
    expect(bannerSeed("o", "v", new Date("2026-11-17T01:00:00Z"))).toBe(bannerSeed("o", "v", new Date("2026-11-17T23:00:00Z")));
    expect(bannerSeed("o", "v", new Date("2026-11-17T01:00:00Z"))).not.toBe(bannerSeed("o", "v", new Date("2026-11-18T01:00:00Z")));
    expect(bannerSeed("o", "v")).not.toBe(bannerSeed("o", "w"));
  });

  it("stablePick: misma semilla, mismo elemento; lista vacía, null", () => {
    const items = ["a", "b", "c", "d", "e"];
    expect(stablePick(items, "x")).toBe(stablePick(items, "x"));
    expect(new Set(Array.from({ length: 40 }, (_, i) => stablePick(items, `s${i}`))).size).toBeGreaterThan(1);
    expect(stablePick([], "x")).toBeNull();
  });

  it("solo hay dos vistas previas válidas", () => {
    expect(previewOf("public")).toBe("public");
    expect(previewOf("friend")).toBe("friend");
    expect(previewOf("self")).toBeNull();
    expect(previewOf(["friend"])).toBeNull();
  });
});

describe("featuredOf", () => {
  it("acepta ids válidos, sin repetir y como mucho tres", async () => {
    const { featuredOf, MAX_FEATURED } = await import("@/lib/shared/profile");
    const id = (n: number) => `c0000000000000000000000${n}`;
    expect(featuredOf(`${id(1)},${id(1)}, ${id(2)},nope,${id(3)},${id(4)}`)).toEqual([id(1), id(2), id(3)]);
    expect(featuredOf("").length).toBe(0);
    expect(featuredOf(42)).toEqual([]);
    expect(MAX_FEATURED).toBe(3);
  });
});
