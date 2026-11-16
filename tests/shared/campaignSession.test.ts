import { describe, expect, it } from "vitest";
import { inviteCodeFrom, parseMilestoneLevel, parseRsvp, parseSessionBody, placeUrl, rsvpCounts } from "@/lib/shared/campaignSession";

const NOW = Date.parse("2026-11-16T12:00:00Z");

describe("parseSessionBody", () => {
  it("acepta una fecha futura y recorta los textos", () => {
    const r = parseSessionBody({ at: "2026-11-22T17:00:00Z", place: "  Discord  ", note: " Traed dados " }, NOW);
    expect(r.errors).toEqual({});
    expect(r.value.place).toBe("Discord");
    expect(r.value.note).toBe("Traed dados");
    expect(r.value.at.toISOString()).toBe("2026-11-22T17:00:00.000Z");
  });

  it("rechaza fechas inválidas, pasadas o a más de un año", () => {
    expect(parseSessionBody({ at: "mañana" }, NOW).errors.at).toBeDefined();
    expect(parseSessionBody({}, NOW).errors.at).toBeDefined();
    expect(parseSessionBody({ at: "2026-11-01T10:00:00Z" }, NOW).errors.at).toMatch(/pasado/);
    expect(parseSessionBody({ at: "2028-01-01T10:00:00Z" }, NOW).errors.at).toMatch(/año/);
  });

  it("permite un margen de horas por la zona horaria", () => {
    expect(parseSessionBody({ at: "2026-11-16T02:00:00Z" }, NOW).errors).toEqual({});
  });

  it("limita la longitud del lugar y de la nota", () => {
    const r = parseSessionBody({ at: "2026-11-22T17:00:00Z", place: "x".repeat(201), note: "y".repeat(501) }, NOW);
    expect(r.errors.place).toBeDefined();
    expect(r.errors.note).toBeDefined();
  });
});

describe("parseRsvp y parseMilestoneLevel", () => {
  it("solo admite las respuestas conocidas", () => {
    expect(parseRsvp("yes")).toBe("yes");
    expect(parseRsvp("maybe")).toBe("maybe");
    expect(parseRsvp("si")).toBeNull();
  });

  it("solo admite niveles enteros entre 2 y 20", () => {
    expect(parseMilestoneLevel(5)).toBe(5);
    expect(parseMilestoneLevel("20")).toBe(20);
    expect(parseMilestoneLevel(1)).toBeNull();
    expect(parseMilestoneLevel(21)).toBeNull();
    expect(parseMilestoneLevel(3.5)).toBeNull();
  });

  it("cuenta las respuestas", () => {
    expect(rsvpCounts([{ answer: "yes" }, { answer: "yes" }, { answer: "no" }])).toEqual({ yes: 2, maybe: 0, no: 1 });
  });
});

describe("placeUrl", () => {
  it("reconoce enlaces http(s) y nada más", () => {
    expect(placeUrl("https://discord.gg/abc")).toBe("https://discord.gg/abc");
    expect(placeUrl("Casa de Ana")).toBeNull();
    expect(placeUrl("javascript:alert(1)")).toBeNull();
  });
});

describe("inviteCodeFrom", () => {
  it("saca el código de un enlace completo o lo acepta suelto", () => {
    expect(inviteCodeFrom("https://roll2go.app/join/AbC_12-xyz")).toBe("AbC_12-xyz");
    expect(inviteCodeFrom("  AbC_12-xyz ")).toBe("AbC_12-xyz");
    expect(inviteCodeFrom("hola mundo")).toBeNull();
    expect(inviteCodeFrom("")).toBeNull();
  });
});
