import { beforeEach, describe, expect, it, vi } from "vitest";
import { actionIntent, parseAction, versionOf } from "@/lib/shared/assistantActions";

// Acciones confirmadas del Asistente de Rol (fase 6, AC-26). Las reglas de cada operación (límite de preparados, qué
// se puede equipar) ya las prueban los tests de la ficha: aquí, la orquestación.
const OWNER = "a00000000000000000000001";
const CHAR = "b00000000000000000000001";
const WIZARD = { book: "phb", key: "class:wizard|xphb" };
const FIREBALL = { book: "phb", key: "spell:fireball|xphb" };

const state = vi.hoisted(() => ({
  found: null as null | Record<string, unknown>,
  spellOp: { ok: true } as { ok: boolean; error?: string; sheet?: unknown },
  invOp: { ok: true } as { ok: boolean; error?: string; sheet?: unknown },
  applied: [] as unknown[],
}));
const sheet = () => ({
  version: 2,
  levels: [{}, {}, {}],
  prepared: { "class:wizard|xphb": [{ book: "phb", key: "spell:shield|xphb" }] },
  inventory: { items: [
    { id: "l1", ref: { book: "phb", key: "item:leather armor|xphb" }, name: "Armadura de cuero", equipped: false },
    { id: "l2", ref: { book: "phb", key: "item:shield|xphb" }, name: "Escudo", equipped: true },
  ] },
});
vi.mock("@/lib/server/characters/characterAccess", () => ({ loadCharacterFor: async (userId: string) => (userId === OWNER ? state.found : null) }));
vi.mock("@/lib/server/characters/sheetEdits", () => ({
  applySpellOperation: async (_u: string, _id: string, op: unknown) => (state.applied.push(op), { ok: true, spells: {} }),
  saveInventory: async (_u: string, _id: string, op: unknown) => (state.applied.push(op), { ok: true, inventory: {} }),
}));
vi.mock("@/lib/server/catalog/catalog", () => ({
  listNameIndex: async () => [{ ref: FIREBALL, kind: "spell", name: "Fireball", nameEs: "Bola de fuego" }],
  getEntriesIn: async () => [{ ref: FIREBALL, name: "Fireball", nameEs: "Bola de fuego" }],
}));
vi.mock("@/lib/server/ids", () => ({ newId: () => "nuevo" }));
vi.mock("@/lib/rules/dnd2024/derive", () => ({
  derive: (s: { inventory: { items: { equipped: boolean }[] } }) => ({
    ac: 10 + s.inventory.items.filter((i) => i.equipped).length,
    proficiencyBonus: 2,
    spells: { blocks: [{ class: WIZARD, name: "Mago", mode: "spellbook", preparedLimit: 6, always: [] }], slots: {}, other: [] },
  }),
}));
vi.mock("@/lib/rules/dnd2024/spells/spellOps", () => ({
  applySpellOp: (s: ReturnType<typeof sheet>, op: { ref: unknown }) =>
    state.spellOp.ok ? { ok: true, sheet: { ...s, prepared: { "class:wizard|xphb": [...s.prepared["class:wizard|xphb"], op.ref] } } } : state.spellOp,
}));
vi.mock("@/lib/rules/dnd2024/sheet/edits", () => ({
  applyInventoryOp: (s: ReturnType<typeof sheet>, op: { id: string; equipped: boolean }) =>
    state.invOp.ok
      ? { ok: true, sheet: { ...s, inventory: { items: s.inventory.items.map((i) => (i.id === op.id ? { ...i, equipped: op.equipped } : i)) } } }
      : state.invOp,
}));

const { proposeAction, applyAction } = await import("@/lib/server/chat/actions");

beforeEach(() => {
  state.found = { sheet: sheet(), entries: new Map(), books: ["phb"], outdated: false, character: {} };
  state.spellOp = { ok: true };
  state.invOp = { ok: true };
  state.applied = [];
});

describe("actionIntent", () => {
  it("solo órdenes, no consultas", () => {
    expect(actionIntent("Prepárame Bola de fuego")).toMatchObject({ type: "prepareSpell" });
    expect(actionIntent("quiero dejar de preparar escudo")).toMatchObject({ type: "unprepareSpell" });
    expect(actionIntent("Equípame la armadura de cuero")).toMatchObject({ type: "equipItem", text: " la armadura de cuero" });
    expect(actionIntent("quítate el escudo")).toMatchObject({ type: "unequipItem" });
    expect(actionIntent("¿Debería preparar Bola de fuego?")).toBeNull();
    expect(actionIntent("¿Qué armadura me conviene?")).toBeNull();
  });
});

describe("versionOf y parseAction", () => {
  it("la huella cambia si cambian los datos", () => {
    expect(versionOf({ a: 1 })).toBe(versionOf({ a: 1 }));
    expect(versionOf({ a: 1 })).not.toBe(versionOf({ a: 2 }));
  });

  it("solo los campos del contrato y con su forma", () => {
    const ok = { type: "equipItem", characterId: CHAR, label: "x", changes: ["y"], itemId: "l1", version: "abc", isDm: true, op: { op: "remove" } };
    expect(parseAction(ok)).toEqual({ type: "equipItem", characterId: CHAR, label: "x", changes: ["y"], itemId: "l1", version: "abc" });
    expect(parseAction({ ...ok, type: "deleteCharacter" })).toBeNull();
    expect(parseAction({ ...ok, characterId: "../x" })).toBeNull();
    expect(parseAction({ type: "prepareSpell", characterId: CHAR, version: "a" })).toBeNull();
  });
});

describe("proposeAction", () => {
  it("prepara un conjuro: propuesta con el cambio y la versión, sin guardar nada", async () => {
    const p = await proposeAction(OWNER, CHAR, "Prepárame Bola de fuego");
    expect(p).toMatchObject({
      action: {
        type: "prepareSpell", label: "Preparar Bola de fuego como conjuro de Mago",
        changes: ["Conjuros preparados de Mago: 1 de 6 → 2 de 6"], spell: FIREBALL, casterClass: WIZARD,
      },
    });
    expect(state.applied).toEqual([]);
  });

  it("equipar: el cambio de CA; el motivo si no se puede", async () => {
    const p = await proposeAction(OWNER, CHAR, "equípame la armadura de cuero");
    expect(p).toMatchObject({ action: { type: "equipItem", itemId: "l1", changes: ["Armadura de cuero: sin equipar → equipado", "CA: 11 → 12"] } });
    expect(await proposeAction(OWNER, CHAR, "equípame el escudo")).toEqual({ error: "Escudo ya está equipado." });
    state.invOp = { ok: false, error: "Solo se pueden equipar armaduras…" };
    expect(await proposeAction(OWNER, CHAR, "equípame la armadura de cuero")).toEqual({ error: "Solo se pueden equipar armaduras…" });
    // Con una normal y otra mejorada, la confirmación dice cuál es
    state.invOp = { ok: true };
    const s = sheet();
    const line = s.inventory.items[0];
    const better = { ...s, inventory: { items: [line, { ...line, id: "l3", name: `${line.name} +1`, bonus: 1 }] } };
    const entries = new Map([[`${line.ref.book}:${line.ref.key}`, { name: "Leather Armor", nameEs: line.name }]]);
    state.found = { ...state.found, sheet: better, entries };
    expect(await proposeAction(OWNER, CHAR, "equípame la armadura de cuero +1")).toMatchObject({ action: { itemId: "l3", label: "Equipar Armadura de cuero +1" } });
    expect(await proposeAction(OWNER, CHAR, "equípame la armadura de cuero")).toMatchObject({ action: { itemId: "l1", label: "Equipar Armadura de cuero" } });
    // Sin un objeto del inventario no es una petición de cambio: ni propuesta ni error
    expect(await proposeAction(OWNER, CHAR, "equípame la espada vorpal")).toBeNull();
    expect(await proposeAction(OWNER, CHAR, "Ponme un ejemplo de turno de combate")).toBeNull();
    expect(await proposeAction(OWNER, CHAR, "Prepárame una build para nivel 5")).toBeNull();
  });

  it("nada si no es el dueño o si no se pide un cambio", async () => {
    expect(await proposeAction("a00000000000000000000002", CHAR, "Prepárame Bola de fuego")).toBeNull();
    expect(await proposeAction(OWNER, CHAR, "¿Qué hace Bola de fuego?")).toBeNull();
  });
});

describe("applyAction (AC-26)", () => {
  it("aplica con la operación que arma el servidor si la versión coincide", async () => {
    const p = (await proposeAction(OWNER, CHAR, "equípame la armadura de cuero")) as { action: Parameters<typeof applyAction>[1] };
    expect(await applyAction(OWNER, p.action)).toEqual({ ok: true, applied: true });
    expect(state.applied).toEqual([{ op: "update", id: "l1", equipped: true }]);
  });

  it("si el personaje ha cambiado desde la propuesta, 409 y no se toca nada", async () => {
    const p = (await proposeAction(OWNER, CHAR, "Prepárame Bola de fuego")) as { action: Parameters<typeof applyAction>[1] };
    (state.found!.sheet as ReturnType<typeof sheet>).prepared["class:wizard|xphb"].push({ book: "phb", key: "spell:light|xphb" });
    expect(await applyAction(OWNER, p.action)).toMatchObject({ ok: false, status: 409 });
    expect(state.applied).toEqual([]);
  });

  it("otro usuario: 404", async () => {
    const p = (await proposeAction(OWNER, CHAR, "Prepárame Bola de fuego")) as { action: Parameters<typeof applyAction>[1] };
    expect(await applyAction("a00000000000000000000002", p.action)).toMatchObject({ ok: false, status: 404 });
    expect(state.applied).toEqual([]);
  });
});
