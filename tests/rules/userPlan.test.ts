import { describe, expect, it } from "vitest";
import { entryHash, planUserImport, type StoredEntry } from "@/lib/rules/import/userPlan";
import type { BrewEntry, ConvertedBrew, ImportUnit } from "@/lib/rules/import/brew";

const entry = (key: string, over: Partial<BrewEntry> = {}): BrewEntry => ({
  kind: key.split(":")[0] as BrewEntry["kind"], key, identifier: "x", parent: null, name: key, description: "", srd52: false, page: null, source: "CASA", data: {} as never, ...over,
});
const unit = (e: BrewEntry, children: string[] = []): ImportUnit =>
  ({ key: e.key, kind: e.kind, name: e.name, source: e.source, detail: "", children, requires: e.parent?.key ?? null, notes: [] });
const brew = (entries: BrewEntry[], units: ImportUnit[], failed: string[] = []): ConvertedBrew =>
  ({ sources: [{ id: "CASA", name: "Casa", authors: [], url: "" }], edition: null, units, entries: new Map(entries.map((e) => [e.key, e])), problems: [], ignored: [], failed });

const A = entry("feat:a|casa");
const B = entry("feat:b|casa");
const stored = (e: BrewEntry, over: Omit<Partial<StoredEntry>, "origin"> & { origin?: Partial<NonNullable<StoredEntry["origin"]>> } = {}): StoredEntry =>
  ({ key: e.key, superseded: false, parent: e.parent?.key ?? null, ...over, origin: { source: "CASA", hash: entryHash(e), ...over.origin } });
const plan = (converted: ConvertedBrew, had: StoredEntry[], over: { selected?: string[]; useNew?: string[]; available?: string[] } = {}) =>
  planUserImport({
    converted, stored: had, available: (k) => !!over.available?.includes(k),
    selected: over.selected ? new Set(over.selected) : null, useNew: new Set(over.useNew),
  });
const keys = (list: { key: string }[]) => list.map((e) => e.key);

describe("entryHash", () => {
  it("no depende del orden de las propiedades y sí de su contenido", () => {
    expect(entryHash(entry("feat:a|x", { data: { a: 1, b: { c: 2, d: 3 } } as never }))).toBe(entryHash(entry("feat:a|x", { data: { b: { d: 3, c: 2 }, a: 1 } as never })));
    expect(entryHash(entry("feat:a|x", { description: "otra" }))).not.toBe(entryHash(entry("feat:a|x")));
    expect(entryHash(entry("feat:a|x", { data: [1, 2] as never }))).not.toBe(entryHash(entry("feat:a|x", { data: [2, 1] as never })));
  });
});

describe("planUserImport", () => {
  const one = brew([A], [unit(A)]);

  it("nueva: se escribe", () => {
    const out = plan(one, []);
    expect([out.states.get(A.key), keys(out.write)]).toEqual(["new", [A.key]]);
  });

  it("igual: nada", () => {
    const out = plan(one, [stored(A)]);
    expect([out.states.get(A.key), out.write, out.replace, out.restore]).toEqual(["same", [], [], []]);
  });

  it("cambia sin editar: se actualiza", () => {
    const out = plan(one, [stored(A, { origin: { hash: "vieja" } })]);
    expect([out.states.get(A.key), keys(out.write)]).toEqual(["changed", [A.key]]);
  });

  it("cambia y la has editado: se conserva la tuya salvo que pidas la nueva", () => {
    const had = [stored(A, { origin: { hash: "vieja", edited: true } })];
    expect(plan(one, had).states.get(A.key)).toBe("conflict");
    expect(plan(one, had).write).toEqual([]);
    expect(keys(plan(one, had, { useNew: [A.key] }).write)).toEqual([A.key]);
  });

  it("editada pero sin cambios en el archivo: se queda la tuya", () => {
    expect(plan(one, [stored(A, { origin: { edited: true } })]).states.get(A.key)).toBe("same");
  });

  it("ya no viene: se marca como sustituida, una sola vez", () => {
    expect(plan(one, [stored(A), stored(B)]).replace).toEqual([B.key]);
    expect(plan(one, [stored(A), stored(B, { superseded: true, origin: { replaced: true } })]).replace).toEqual([]);
  });

  it("si esta vez no se ha podido convertir, no cuenta como que ya no viene", () => {
    expect(plan(brew([A], [unit(A)], [B.key]), [stored(A), stored(B)]).replace).toEqual([]);
  });

  it("vuelve a venir: deja de estar sustituida; si la editaste, con lo tuyo", () => {
    const back = { superseded: true, origin: { replaced: true } };
    expect(plan(one, [stored(A, back)])).toMatchObject({ restore: [A.key], write: [] });
    expect(keys(plan(one, [stored(A, { ...back, origin: { replaced: true, hash: "vieja" } })]).write)).toEqual([A.key]);
    expect(plan(one, [stored(A, { ...back, origin: { replaced: true, hash: "vieja", edited: true } })])).toMatchObject({ restore: [A.key], write: [] });
  });

  it("una clase se compara con sus rasgos, y solo se escribe lo que cambia", () => {
    const klass = entry("class:v|casa");
    const f = entry("classFeature:f|casa", { parent: { key: klass.key } });
    const out = plan(brew([klass, f], [unit(klass, [f.key])]), [stored(klass), stored(f, { origin: { hash: "vieja" } })]);
    expect([out.states.get(klass.key), keys(out.write)]).toEqual(["changed", [f.key]]);
  });

  it("lo desmarcado se apunta y, si ya estaba en el libro, no se toca", () => {
    const out = plan(brew([A, B], [unit(A), unit(B)]), [stored(B, { origin: { hash: "vieja" } })], { selected: [A.key] });
    expect([keys(out.write), out.skipped, out.replace]).toEqual([[A.key], [B.key], []]);
  });

  it("los rasgos que ya no trae una clase desmarcada tampoco se tocan", () => {
    const klass = entry("class:v|casa");
    const old = entry("classFeature:viejo|casa", { parent: { key: klass.key } });
    const file = brew([A, klass], [unit(A), unit(klass)]);
    expect(plan(file, [stored(klass), stored(old)], { selected: [A.key] }).replace).toEqual([]);
    expect(plan(file, [stored(klass), stored(old)]).replace).toEqual([old.key]);
  });

  describe("una subclase", () => {
    const sub = entry("subclass:e|casa", { parent: { key: "class:v|casa" } });
    const klass = entry("class:v|casa");

    it("sin su clase en ningún sitio no se puede importar", () => {
      const out = plan(brew([sub], [unit(sub)]), []);
      expect([out.states.get(sub.key), out.write, out.skipped]).toEqual(["blocked", [], []]);
      expect(out.reasons.get(sub.key)).toMatch(/clase/);
    });

    it("con su clase en otro libro, sí", () => {
      expect(keys(plan(brew([sub], [unit(sub)]), [], { available: ["class:v|casa"] }).write)).toEqual([sub.key]);
    });

    it("con su clase en el archivo pero sin marcar, no se escribe", () => {
      const file = brew([klass, sub], [unit(klass), unit(sub)]);
      expect(plan(file, []).states.get(sub.key)).toBe("new");
      expect(plan(file, [], { selected: [sub.key] }).write).toEqual([]);
      expect(keys(plan(file, [stored(klass)], { selected: [sub.key] }).write)).toEqual([sub.key]);
    });
  });

  it("lo de otra fuente o hecho a mano no se toca nunca", () => {
    const mine: StoredEntry = { key: "feat:mia|1", superseded: false, parent: null };
    const other = stored(B, { origin: { source: "OTRA" } });
    expect(plan(one, [mine, other]).replace).toEqual([]);
    for (const had of [{ ...mine, key: A.key }, stored(A, { origin: { source: "OTRA" } })]) {
      const out = plan(one, [had], { useNew: [A.key] });
      expect([out.states.get(A.key), out.write]).toEqual(["blocked", []]);
    }
  });

  it("lo que se pide y no está en el archivo se ignora", () => {
    expect(plan(one, [], { selected: ["feat:nada|casa"] })).toMatchObject({ write: [], skipped: [A.key] });
  });
});

describe("lo que no ha cambiado", () => {
  it("se vuelve a enlazar si está marcado, salvo lo que el usuario editó", () => {
    const converted = brew([A, B], [unit(A), unit(B)]);
    expect(keys(plan(converted, [stored(A), stored(B, { origin: { edited: true } })]).relink)).toEqual([A.key]);
    expect(plan(converted, [stored(A), stored(B)], { selected: [B.key] }).relink.map((e) => e.key)).toEqual([B.key]);
    expect(plan(converted, []).relink).toEqual([]);
  });
});
