import { describe, expect, it } from "vitest";
import { filterUnits, initialSelection, selectionSummary, setUnits, toggleUnit } from "@/lib/shared/importSelection";
import type { PreviewUnit } from "@/lib/shared/bookImport";

const unit = (key: string, over: Partial<PreviewUnit> = {}): PreviewUnit => ({
  key, kind: key.split(":")[0] as PreviewUnit["kind"], name: key.split(":")[1], source: "CASA", detail: "", children: [], requires: null,
  notes: [], state: "new", checked: true, needsParent: false, ...over,
});
const vigia = unit("class:Vigía", { children: ["classFeature:a", "classFeature:b"] });
const escudo = unit("subclass:Escudo", { requires: vigia.key, needsParent: true, detail: "Vigía" });
const lanza = unit("subclass:Lanza", { requires: vigia.key, needsParent: true });
const units = [vigia, escudo, lanza, unit("spell:Ráfaga"), unit("spell:Niebla"), unit("subclass:Huérfana", { state: "blocked", checked: false })];
const list = (s: Set<string>) => [...s].sort();

describe("selección de lo que se importa", () => {
  it("empieza con lo que viene marcado", () => {
    expect(initialSelection([vigia, unit("spell:x", { checked: false })])).toEqual(new Set([vigia.key]));
  });

  it("marcar una subclase marca su clase; desmarcar la clase desmarca sus subclases", () => {
    const on = toggleUnit(units, new Set(), escudo.key);
    expect(list(on)).toEqual([vigia.key, escudo.key]);
    expect(list(toggleUnit(units, new Set([...on, "spell:Niebla"]), vigia.key))).toEqual(["spell:Niebla"]);
  });

  it("si su clase ya está en otro libro, cada una va por su cuenta", () => {
    const free = [vigia, { ...escudo, needsParent: false }];
    expect(list(toggleUnit(free, new Set(), escudo.key))).toEqual([escudo.key]);
    expect(list(toggleUnit(free, new Set([vigia.key, escudo.key]), vigia.key))).toEqual([escudo.key]);
  });

  it("lo bloqueado no se marca", () => {
    expect(toggleUnit(units, new Set(), "subclass:Huérfana").size).toBe(0);
    expect(setUnits(units, new Set(), units.map((u) => u.key), true).has("subclass:Huérfana")).toBe(false);
  });

  it("el buscador ignora tildes y mayúsculas, y «Todos» solo toca lo filtrado", () => {
    const found = filterUnits(units, "rafaga", "spell");
    expect(found.map((u) => u.name)).toEqual(["Ráfaga"]);
    expect(filterUnits(units, "vigia", "subclass").map((u) => u.name)).toEqual(["Escudo"]);
    expect(list(setUnits(units, new Set(["spell:Niebla"]), found.map((u) => u.key), true))).toEqual(["spell:Niebla", "spell:Ráfaga"]);
  });

  it("el total cuenta los rasgos que entran con cada cosa", () => {
    expect(selectionSummary(units, new Set([vigia.key, escudo.key]))).toEqual({ units: 2, entries: 4 });
  });
});
