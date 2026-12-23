import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { applyPush, MAX_PUSH_CHANGES, pushContext } from "@/lib/rules/dnd2024/export/push";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Dnd2024SheetV2 } from "@/lib/rules/dnd2024/sheet/sheet";
import { B, CLASS, ref, wizard, wizardEntries } from "./sample";

const sheet = (extra: Partial<Dnd2024SheetV2> = {}): Dnd2024SheetV2 => {
  const s = wizard(extra);
  s.inventory.items.push({ id: "cuerda", ref: null, name: "Cuerda", quantity: 2, equipped: false, notes: "", weight: 5 });
  return s;
};
const lineId = (temp: string) => `linea-${temp}`;
const ctxFor = (s: Dnd2024SheetV2) => pushContext(s, wizardEntries, (r) => wizardEntries.get(refKey(r)) ?? null, lineId);
const push = (changes: unknown, s = sheet()) => applyPush(s, changes, ctxFor(s));
const ok = (r: ReturnType<typeof push>) => {
  if (!r.ok) throw new Error(r.error);
  return r;
};

describe("applyPush", () => {
  it("PG, inspiración, estados, agotamiento, monedas y PX", () => {
    const max = derive(sheet(), wizardEntries).hp.max;
    const r = ok(push([
      { kind: "hp", current: max - 1, temp: 3 }, { kind: "inspiration", value: true }, { kind: "condition", key: "poisoned", active: true },
      { kind: "exhaustion", level: 2 }, { kind: "coins", coins: { cp: 1, sp: 2, ep: 0, gp: 30, pp: 0 } }, { kind: "xp", value: 400 },
    ]));
    expect(r.sheet).toMatchObject({
      hp: { current: max - 1, temp: 3 }, heroicInspiration: true, conditions: ["poisoned"], exhaustion: 2, xp: 400,
      inventory: { coins: { cp: 1, sp: 2, ep: 0, gp: 30, pp: 0 } },
    });
  });

  it("espacios, dados de golpe y conjuros preparados, por las claves de lo exportado", () => {
    const r = ok(push([
      { kind: "slot", level: "1", used: 1 }, { kind: "hitDice", classId: CLASS, used: 1 },
      { kind: "prepare", caster: CLASS, spell: ref("spell:magic missile|xphb"), prepared: true },
      { kind: "prepare", caster: CLASS, spell: ref("spell:shield|xphb"), prepared: false },
    ]));
    expect(r.sheet.slotsUsed).toEqual({ "1": 1 });
    expect(r.sheet.hitDiceUsed).toEqual({ [`${B}:class:wizard|xphb`]: 1 });
    expect(r.sheet.prepared?.["class:wizard|xphb"]?.map((x) => x.key)).toEqual(["spell:magic missile|xphb"]);
  });

  it("equipo: cambiar, quitar y añadir; lo añadido devuelve su id de línea", () => {
    const r = ok(push([
      { kind: "itemUpdate", line: "cuerda", quantity: 1, equipped: false },
      { kind: "itemAdd", temp: "foundry1", name: "Gema", quantity: 3, weight: 0.5, ref: null },
      { kind: "itemAdd", temp: "foundry2", name: "Cuerda", quantity: 1, weight: 5, ref: null },
    ]));
    expect(r.sheet.inventory.items.find((i) => i.id === "cuerda")?.quantity).toBe(1);
    expect(r.sheet.inventory.items.find((i) => i.name === "Gema")).toMatchObject({ id: "linea-foundry1", quantity: 3, weight: 0.5 });
    // Cada objeto de Foundry, su línea: si se sumaran, dos objetos compartirían una y sus cantidades se pisarían
    expect(r.added).toEqual({ foundry1: "linea-foundry1", foundry2: "linea-foundry2" });
    const removed = ok(push([{ kind: "itemRemove", line: "cuerda" }]));
    expect(removed.sheet.inventory.items.some((i) => i.id === "cuerda")).toBe(false);
  });

  it("si se repite el envío de un objeto ya añadido, no se duplica", () => {
    const change = { kind: "itemAdd", temp: "f1", name: "Gema", quantity: 1, weight: 0, ref: null };
    const first = ok(push([change])).sheet;
    const again = ok(push([change], first));
    expect(again.sheet.inventory.items.filter((i) => i.name === "Gema")).toHaveLength(1);
    expect(again.added).toEqual({ f1: "linea-f1" });
  });

  it("un objeto añadido llega equipado y sintonizado si la ficha lo admite; si no, sin eso", () => {
    const base = { kind: "itemAdd", quantity: 1, weight: 1, ref: null, equipped: true, attuned: true };
    const r = ok(push([{ ...base, temp: "a", name: "Capa rara", equipment: true }, { ...base, temp: "b", name: "Piedra", equipment: false }]));
    expect(r.sheet.inventory.items.find((i) => i.name === "Capa rara")).toMatchObject({ equipped: true, attuned: true });
    expect(r.sheet.inventory.items.find((i) => i.name === "Piedra")).toMatchObject({ equipped: false, attuned: true });
  });

  it("primero se libera y después se ocupa: cambiar un objeto sintonizado con el cupo lleno", () => {
    const s = sheet();
    for (const id of ["a", "b", "c", "d"]) s.inventory.items.push({ id, ref: null, name: id, quantity: 1, equipped: false, notes: "", attuned: id !== "d" });
    const r = ok(push([{ kind: "itemUpdate", line: "d", attuned: true }, { kind: "itemUpdate", line: "a", attuned: false }], s));
    expect(r.sheet.inventory.items.filter((i) => i.attuned).map((i) => i.id)).toEqual(["b", "c", "d"]);
  });

  it("el error dice qué objeto falla", () => {
    const r = push([{ kind: "itemUpdate", line: "cuerda", equipped: true }]);
    expect(!r.ok && r.error).toMatch(/^Cuerda: /);
  });

  it.each([
    ["PG por encima del máximo", { kind: "hp", current: 999, temp: 0 }],
    ["un estado que no existe", { kind: "condition", key: "flying", active: true }],
    ["un uso de un rasgo que no tiene", { kind: "featureUse", key: "nada", used: 1 }],
    ["un objeto de otra línea", { kind: "itemUpdate", line: "otra", quantity: 1 }],
    ["bajar los PX", { kind: "xp", value: 0 }],
    ["más PX de los que admite la ficha", { kind: "xp", value: 355_001 }],
    ["espacios que no tiene", { kind: "slot", level: "9", used: 1 }],
    ["un tipo desconocido", { kind: "level", value: 20 }],
  ])("%s: no se guarda nada", (_n, bad) => {
    const r = push([{ kind: "inspiration", value: true }, bad], sheet({ xp: 300 }));
    expect(r.ok).toBe(false);
  });

  it("lista vacía, que no es lista o demasiado larga: no vale", () => {
    expect(push([]).ok).toBe(false);
    expect(push({ kind: "hp" }).ok).toBe(false);
    expect(push(Array.from({ length: MAX_PUSH_CHANGES + 1 }, () => ({ kind: "inspiration", value: true }))).ok).toBe(false);
  });
});
