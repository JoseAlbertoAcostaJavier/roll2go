import { beforeEach, describe, expect, it, vi } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Ref } from "@/lib/rules/types";
import { B, wizard, wizardEntries } from "../dnd2024/export/sample";

const OWNER = "a00000000000000000000001";
const CHAR = "b00000000000000000000001";
const KEY = "A".repeat(43);
const BASE = new Date("2026-12-21T10:00:00.000Z");

const state = vi.hoisted(() => ({ items: [] as { ref: Ref; kind: string; name: string; nameEs: string | null }[] }));
const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/Character", () => ({ Character: db.model("Character") }));
vi.mock("@/lib/server/characters/foundryUpdateKey", () => ({
  findByUpdateKey: async (id: unknown, key: unknown) => (id === CHAR && key === KEY ? { _id: CHAR, owner: OWNER, updatedAt: BASE } : null),
}));
vi.mock("@/lib/server/characters/writeAccess", () => ({
  loadForWrite: async (userId: string) => (userId === OWNER
    ? { found: { character: { _id: CHAR, sheet: {} }, sheet: wizard(), books: [B], entries: wizardEntries } }
    : { failure: { ok: false, status: 404, error: "Personaje no encontrado." } }),
}));
vi.mock("@/lib/server/catalog/catalog", () => ({
  getEntriesIn: async (refs: Ref[]) => refs.flatMap((r) => wizardEntries.get(refKey(r)) ?? []),
  resolveRef: async (r: Ref) => wizardEntries.get(refKey(r)) ?? null,
  listNameIndex: async () => state.items,
}));

const limit = vi.hoisted(() => ({ ok: true }));
vi.mock("@/lib/server/rateLimit", () => ({ rateLimit: async () => ({ ok: limit.ok, retryAfter: 60 }) }));

const { pushByKey } = await import("@/lib/server/characters/foundryPush");

const body = (changes: unknown, base = BASE.toISOString()) => ({ characterId: CHAR, key: KEY, base, changes });

beforeEach(() => {
  limit.ok = true;
  db.reset();
  state.items = [];
  db.results["Character.findOneAndUpdate"] = (f: { updatedAt: Date }) => (f.updatedAt.getTime() === BASE.getTime() ? { _id: CHAR, updatedAt: new Date("2026-12-21T11:00:00.000Z") } : null);
});

describe("pushByKey", () => {
  it("con la clave buena guarda la hoja nueva, solo si no ha cambiado, y devuelve la fecha nueva", async () => {
    const r = await pushByKey(body([{ kind: "inspiration", value: true }]));
    expect(r).toEqual({ ok: true, updatedAt: "2026-12-21T11:00:00.000Z", added: {} });
    const [filter, update] = db.callsOf("Character", "findOneAndUpdate")[0] as [Record<string, unknown>, { $set: { sheet: { heroicInspiration: boolean } } }];
    expect(filter).toEqual({ _id: CHAR, "sheet.version": 2, updatedAt: BASE });
    expect(update.$set.sheet.heroicInspiration).toBe(true);
  });

  it.each([
    ["sin clave", { characterId: CHAR }],
    ["con otra clave", { characterId: CHAR, key: "B".repeat(43), base: BASE.toISOString(), changes: [] }],
    ["de otro personaje", { characterId: "b00000000000000000000009", key: KEY, base: BASE.toISOString(), changes: [] }],
    ["sin cuerpo", null],
  ])("%s: el mismo 404 y nada escrito", async (_n, b) => {
    expect(await pushByKey(b)).toEqual({ ok: false, status: 404, error: "Clave no válida o anulada." });
    expect(db.callsOf("Character", "findOneAndUpdate")).toEqual([]);
  });

  it("si la ficha cambió desde que se leyó, 412 y nada escrito", async () => {
    expect(await pushByKey(body([{ kind: "inspiration", value: true }], "2026-12-20T00:00:00.000Z"))).toMatchObject({ ok: false, status: 412 });
    expect(db.callsOf("Character", "findOneAndUpdate")).toEqual([]);
    // Y si cambia justo entre leer y guardar, tampoco se pisa
    db.results["Character.findOneAndUpdate"] = null;
    expect(await pushByKey(body([{ kind: "inspiration", value: true }]))).toMatchObject({ ok: false, status: 412 });
  });

  it("el límite se comprueba antes de escribir: nunca se rechaza algo ya guardado", async () => {
    limit.ok = false;
    expect(await pushByKey(body([{ kind: "inspiration", value: true }]))).toMatchObject({ ok: false, status: 429 });
    expect(db.callsOf("Character", "findOneAndUpdate")).toEqual([]);
  });

  it("un cambio que no vale: 400 y nada escrito", async () => {
    const max = derive(wizard(), wizardEntries).hp.max;
    expect(await pushByKey(body([{ kind: "inspiration", value: true }, { kind: "hp", current: max + 1, temp: 0 }]))).toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("Character", "findOneAndUpdate")).toEqual([]);
  });

  it("un objeto nuevo con el nombre de uno solo de sus libros se añade como ese; si hay dudas, personalizado", async () => {
    const axe = { book: B, key: "item:handaxe|xphb" };
    state.items = [{ ref: axe, kind: "item", name: "Handaxe", nameEs: "Hacha de mano" }, { ref: { book: B, key: "item:gem|xphb" }, kind: "item", name: "Gem", nameEs: null },
      { ref: { book: B, key: "item:gem2|xphb" }, kind: "item", name: "Gem", nameEs: null }];
    const r = await pushByKey(body([
      { kind: "itemAdd", temp: "f1", name: "hacha de mano", quantity: 1, weight: 2, ref: null },
      { kind: "itemAdd", temp: "f2", name: "Gem", quantity: 1, weight: 0, ref: null },
    ]));
    expect(r.ok).toBe(true);
    const sheet = (db.callsOf("Character", "findOneAndUpdate")[0][1] as { $set: { sheet: ReturnType<typeof wizard> } }).$set.sheet;
    const names = sheet.inventory.items.map((i) => [i.name, i.ref?.key ?? null]);
    expect(names).toContainEqual([expect.any(String), "item:handaxe|xphb"]);
    expect(names).toContainEqual(["Gem", null]);
  });
});
