import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "a00000000000000000000001";
const OTHER = "a00000000000000000000002";
const CAMPAIGN = "c00000000000000000000001";
const BOOK = "d00000000000000000000001";
const DRAFT = "e00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Campaign", "CharacterDraft"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
// La conversación del asistente que se adopta al guardar el primer borrador (se prueba en history.test.ts)
const adopted = vi.hoisted(() => [] as unknown[][]);
vi.mock("@/lib/server/chat/history", () => ({ adoptCreationConversation: async (...args: unknown[]) => void adopted.push(args) }));

const { createDraft, updateDraft, deleteDraft, getDraft, listDrafts, draftHref, DRAFT_MAX_CHARS, MAX_DRAFTS } =
  await import("@/lib/server/characters/drafts");

const input = (over: Record<string, unknown> = {}) => ({
  system: "dnd-2024", campaign: "", books: [BOOK, "no-es-un-id"], data: JSON.stringify({ name: "Engel" }),
  name: "  Engel  ", line: "Humano · Acólito", classIcon: "", stepsDone: 2, stepsTotal: 6, ...over,
});

beforeEach(() => db.reset());

describe("createDraft", () => {
  it("rechaza un sistema sin creador, una campaña con id no válido o un formulario que no es un objeto JSON", async () => {
    expect(await createDraft(USER, input({ system: "pf2" }))).toMatchObject({ ok: false, status: 400 });
    expect(await createDraft(USER, input({ campaign: "nope" }))).toMatchObject({ ok: false, status: 400 });
    expect(await createDraft(USER, input({ data: "no es json" }))).toMatchObject({ ok: false, errors: { data: expect.any(String) } });
    expect(await createDraft(USER, input({ data: "[1,2]" }))).toMatchObject({ ok: false });
    expect(await createDraft(USER, input({ data: "x".repeat(DRAFT_MAX_CHARS + 1) }))).toMatchObject({ ok: false });
    expect(db.callsOf("CharacterDraft", "create")).toHaveLength(0);
  });

  it("con campaña, solo si eres miembro (si no, 404 como el resto de la campaña)", async () => {
    db.results["Campaign.exists"] = null;
    expect(await createDraft(USER, input({ campaign: CAMPAIGN }))).toMatchObject({ ok: false, status: 404 });
    expect(db.callsOf("Campaign", "exists")[0][0]).toEqual({ _id: CAMPAIGN, members: USER });
  });

  it("no pasa del límite de borradores por usuario", async () => {
    db.results["CharacterDraft.countDocuments"] = MAX_DRAFTS;
    expect(await createDraft(USER, input())).toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("CharacterDraft", "create")).toHaveLength(0);
  });

  it("permite varios del mismo sistema: cada uno es un documento nuevo, con los libros válidos y los textos recortados", async () => {
    db.results["CharacterDraft.countDocuments"] = 3;
    db.results["CharacterDraft.create"] = { _id: DRAFT, updatedAt: new Date("2026-11-15T10:00:00Z") };
    expect(await createDraft(USER, input({ stepsDone: 99 }))).toEqual({ ok: true, id: DRAFT, updatedAt: "2026-11-15T10:00:00.000Z" });
    expect(db.callsOf("CharacterDraft", "create")[0][0]).toMatchObject({
      owner: USER, systemId: "dnd-2024", campaign: null, books: [BOOK], name: "Engel", line: "Humano · Acólito", stepsDone: 20, stepsTotal: 6,
    });
    // Lo hablado con el asistente antes de guardar pasa a este borrador
    expect(adopted).toContainEqual([USER, "dnd-2024", null, DRAFT]);
  });
});

describe("updateDraft", () => {
  it("solo sustituye un borrador tuyo; si no existe (o es de otro), 404", async () => {
    db.results["CharacterDraft.findOneAndUpdate"] = null;
    expect(await updateDraft(USER, DRAFT, input())).toMatchObject({ ok: false, status: 404 });
    expect(db.callsOf("CharacterDraft", "findOneAndUpdate")[0][0]).toEqual({ _id: DRAFT, owner: USER });

    db.results["CharacterDraft.findOneAndUpdate"] = { updatedAt: new Date("2026-11-15T11:00:00Z") };
    expect(await updateDraft(USER, DRAFT, input())).toEqual({ ok: true, updatedAt: "2026-11-15T11:00:00.000Z" });
  });

  it("con un id no válido no toca la base de datos", async () => {
    expect(await updateDraft(USER, "nope", input())).toMatchObject({ ok: false, status: 404 });
    expect(db.callsOf("CharacterDraft", "findOneAndUpdate")).toHaveLength(0);
  });
});

describe("deleteDraft y getDraft", () => {
  it("borran y leen solo un borrador tuyo; getDraft además exige el mismo sistema y campaña", async () => {
    expect(await deleteDraft(USER, DRAFT)).toEqual({ ok: true });
    expect(db.callsOf("CharacterDraft", "deleteOne")[0][0]).toEqual({ _id: DRAFT, owner: USER });

    db.results["CharacterDraft.findOne"] = { _id: DRAFT, data: "{}", updatedAt: new Date("2026-11-15T10:00:00Z") };
    expect(await getDraft(USER, DRAFT, "dnd-2024", null)).toEqual({ id: DRAFT, data: "{}", updatedAt: "2026-11-15T10:00:00.000Z" });
    expect(db.callsOf("CharacterDraft", "findOne")[0][0]).toEqual({ _id: DRAFT, owner: USER, systemId: "dnd-2024", campaign: null });
  });

  it("con un id no válido no tocan la base de datos", async () => {
    expect(await deleteDraft(USER, "otro")).toMatchObject({ ok: false, status: 404 });
    expect(await deleteDraft(USER, 42)).toMatchObject({ ok: false, status: 404 });
    expect(await getDraft(USER, "otro", "dnd-2024", null)).toBeNull();
    expect(db.callsOf("CharacterDraft", "deleteOne")).toHaveLength(0);
    expect(db.callsOf("CharacterDraft", "findOne")).toHaveLength(0);
  });
});

describe("listDrafts", () => {
  it("marca como no disponible la campaña de la que ya no eres miembro o que ya no existe", async () => {
    const at = new Date("2026-11-15T10:00:00Z");
    const base = { systemId: "dnd-2024", books: [BOOK], name: "Engel", line: "", classIcon: "", stepsDone: 1, stepsTotal: 6, updatedAt: at };
    db.results["CharacterDraft.find"] = [
      { ...base, _id: "1", campaign: null },
      { ...base, _id: "2", campaign: CAMPAIGN },
      { ...base, _id: "3", campaign: "c00000000000000000000009" },
    ];
    db.results["Campaign.find"] = [{ _id: CAMPAIGN, name: "Galatea", members: [OTHER] }];
    const list = await listDrafts(USER);
    expect(list.map((d) => d.campaign)).toEqual([
      null,
      { id: CAMPAIGN, name: "Galatea", available: false },
      { id: "c00000000000000000000009", name: "Campaña eliminada", available: false },
    ]);
    expect(list[0]).toMatchObject({ systemName: "D&D 5.5 (2024)", updatedAt: "2026-11-15T10:00:00.000Z" });
  });

  it("draftHref vuelve al creador con el mismo sistema, campaña y libros, y el id del borrador", () => {
    expect(draftHref({ id: DRAFT, systemId: "dnd-2024", campaign: { id: CAMPAIGN, name: "", available: true }, books: [BOOK] }))
      .toBe(`/characters/new?system=dnd-2024&campaign=${CAMPAIGN}&books=${BOOK}&draft=${DRAFT}`);
    expect(draftHref({ id: DRAFT, systemId: "dnd-2024", campaign: null, books: [] })).toBe(`/characters/new?system=dnd-2024&draft=${DRAFT}`);
  });
});
