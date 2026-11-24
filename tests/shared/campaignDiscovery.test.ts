import { describe, expect, it } from "vitest";
import { freeSeats, isDiscoverable, listingOf, type Recruitment } from "@/lib/shared/campaignDiscovery";

const open: Recruitment = { open: true, maxPlayers: 5, mode: "online", language: "es", experience: "todos", format: "campaña" };

describe("buscador de campañas: reglas de publicación", () => {
  it("las campañas existentes (sin valor guardado) son privadas", () => {
    expect(listingOf(undefined)).toBe("private");
    expect(listingOf("otra cosa")).toBe("private");
    expect(listingOf("public")).toBe("public");
  });

  it("solo aparece si es pública, recluta y le quedan plazas", () => {
    expect(isDiscoverable({ listing: "public", recruitment: open, players: 3 })).toBe(true);
    expect(isDiscoverable({ listing: "unlisted", recruitment: open, players: 3 })).toBe(false);
    expect(isDiscoverable({ listing: "public", recruitment: null, players: 3 })).toBe(false);
    expect(isDiscoverable({ listing: "public", recruitment: { ...open, open: false }, players: 3 })).toBe(false);
    expect(isDiscoverable({ listing: "public", recruitment: open, players: 5 })).toBe(false);
    expect(isDiscoverable({ listing: "public", recruitment: { ...open, maxPlayers: null }, players: 9 })).toBe(true);
  });

  it("las plazas libres nunca son negativas", () => {
    expect(freeSeats({ recruitment: open, players: 7 })).toBe(0);
    expect(freeSeats({ recruitment: open, players: 2 })).toBe(3);
    expect(freeSeats({ recruitment: null, players: 2 })).toBeNull();
  });
});
