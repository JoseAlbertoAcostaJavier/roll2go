import { describe, expect, it } from "vitest";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import { fingerprint } from "@/foundry-module/src/fingerprint";
import { snapshotOf } from "@/foundry-module/src/snapshot";

const feat = (system: Record<string, unknown> = {}) => ({
  name: "Second Wind", effects: [{ name: "x" }],
  system: { description: { value: "<p>Cura</p>" }, uses: { max: "2", spent: 0, recovery: [] }, activities: { a: { type: "heal" } }, ...system },
});

describe("fingerprint", () => {
  it("no cambia con lo que se usa jugando ni con el orden de las claves", () => {
    const base = fingerprint(feat());
    expect(fingerprint(feat({ uses: { max: "2", spent: 2, recovery: [] } }))).toBe(base);
    expect(fingerprint(feat({ quantity: 9, equipped: true, attuned: true, container: "c", prepared: 1, sort: 5 }))).toBe(fingerprint(feat({ quantity: 1, equipped: false, attuned: false, container: null, prepared: 0, sort: 0 })));
    const reordered = { name: "Second Wind", effects: [{ name: "x" }], system: { activities: { a: { type: "heal" } }, uses: { recovery: [], spent: 0, max: "2" }, description: { value: "<p>Cura</p>" } } };
    expect(fingerprint(reordered)).toBe(base);
  });
  it("no cambia con los datos internos de FoundryVTT de los efectos, al encenderlos o al gastar usos de una actividad", () => {
    const withEffect = (stats: object, disabled: boolean, spent: number) => ({
      ...feat({ activities: { a: { type: "heal", uses: { max: "1", spent } } } }),
      effects: [{ name: "x", disabled, _stats: stats, changes: [] }],
    });
    expect(fingerprint(withEffect({ modifiedTime: 1, systemVersion: "6.1.2" }, false, 0)))
      .toBe(fingerprint(withEffect({ modifiedTime: 2, systemVersion: "6.2.0" }, true, 1)));
  });
  it("cambia con el nombre, la descripción, los usos máximos o los efectos", () => {
    const base = fingerprint(feat());
    expect(fingerprint({ ...feat(), name: "Otro" })).not.toBe(base);
    expect(fingerprint(feat({ description: { value: "<p>Editado</p>" } }))).not.toBe(base);
    expect(fingerprint(feat({ uses: { max: "3", spent: 0, recovery: [] } }))).not.toBe(base);
    expect(fingerprint({ ...feat(), effects: [] })).not.toBe(base);
    expect(base).toMatch(/^[0-9a-f]{8}$/);
  });
});

const mark = (instanceId: string, hash: string | null) => ({ [MODULE_ID]: { instanceId, ...(hash ? { hash } : {}) } });

describe("snapshotOf", () => {
  const item = feat();
  const actor = {
    flags: { [MODULE_ID]: { characterId: "c1", url: "http://r/c1", updatedAt: "ayer", pending: true, lines: ["l1", "l2"] } },
    system: { attributes: { hp: { value: 30, max: 42, temp: 5 } } },
    items: [
      { id: "A", type: "feat", ...item, flags: mark("classFeature:second wind@class", fingerprint(item)) },
      { id: "B", type: "feat", ...item, name: "Second Wind editado", flags: mark("classFeature:x@class", fingerprint(item)) },
      { id: "C", type: "weapon", name: "Botín", system: { quantity: 3, equipped: true }, flags: {} },
      { id: "D", type: "class", name: "Wizard", system: { identifier: "wizard" }, flags: {} },
      { id: "E", type: "spell", name: "Fire Bolt", system: { prepared: 2, uses: { spent: 1 } }, flags: mark("spell:fire bolt@x", null) },
    ],
  };
  const s = snapshotOf(actor);

  it("lee el origen, la marca «en curso», las líneas y los PG", () => {
    expect(s.origin).toEqual({ characterId: "c1", url: "http://r/c1", updatedAt: "ayer" });
    expect(s.pending).toBe(true);
    expect(s.importedLines).toEqual(["l1", "l2"]);
    expect(s.hp).toEqual({ value: 30, max: 42, temp: 5 });
  });
  it("solo cuenta lo del módulo, y marca lo editado", () => {
    expect([...s.items.keys()]).toEqual(["classFeature:second wind@class", "classFeature:x@class", "spell:fire bolt@x"]);
    expect(s.items.get("classFeature:second wind@class")).toMatchObject({ id: "A", edited: false });
    expect(s.items.get("classFeature:x@class")).toMatchObject({ id: "B", edited: true });
    // Sin huella guardada no se sabe: se trata como no editado
    expect(s.items.get("spell:fire bolt@x")).toMatchObject({ edited: false, hash: null, state: { spent: 1, prepared: 2 } });
    expect(s.handMadeClass).toEqual(["wizard"]);
    expect(s.handMade).toBe(true);
  });
  it("una ficha de la etapa 2, sin lista de líneas: las saca del inventario importado que tiene", () => {
    const old = snapshotOf({
      flags: { [MODULE_ID]: { characterId: "c1", url: "", updatedAt: "" } }, system: {},
      items: [{ id: "A", type: "loot", name: "Cuerda", flags: mark("linea1", null), system: {} }, { id: "B", type: "feat", name: "Rasgo", flags: mark("classFeature:x@c", null), system: {} }],
    });
    expect(old.importedLines).toEqual(["linea1"]);
  });
  it("una ficha vacía", () => {
    expect(snapshotOf({ flags: {}, system: {}, items: [] })).toEqual({
      origin: null, pending: false, items: new Map(), handMadeClass: [], handMade: false, importedLines: [], allIds: [], hp: { value: 0, max: 0, temp: 0 }, slots: {},
    });
  });
});
