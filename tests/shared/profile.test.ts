import { describe, expect, it } from "vitest";
import { DEFAULT_PRIVACY, canSee, experienceText, playingSinceOf, privacyOf } from "@/lib/shared/profile";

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
  });
});
