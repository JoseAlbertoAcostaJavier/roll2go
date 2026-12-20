import { beforeEach, describe, expect, it, vi } from "vitest";
import { B, wizard, wizardEntries } from "../dnd2024/export/sample";

const OWNER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const CHAR = "b00000000000000000000001";
const KEY = "AAAAAAAAAAAAAAAAAAAAAA";
const ORIGIN = "http://localhost:3000";

const state = vi.hoisted(() => ({ writes: [] as string[] }));
const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/Character", () => ({ Character: db.model("Character") }));
vi.mock("@/lib/server/characters/characterAccess", () => ({
  OUTDATED_SHEET_ERROR: "antigua",
  loadCharacterFor: async (userId: string, id: string, mode: string) => {
    if (mode === "write" && userId === OWNER) state.writes.push(id);
    return userId === OWNER || mode === "read" ? {
      character: { _id: id, owner: OWNER, name: "Gromar", pronouns: [], backstory: "", updatedAt: new Date(0) },
      sheet: wizard(), books: [B], outdated: false, entries: wizardEntries,
    } : null;
  },
}));
vi.mock("@/lib/server/catalog/catalog", () => ({ getEntries: async () => [] }));
vi.mock("@/lib/server/catalog/books", () => ({ booksByIds: async () => [] }));
vi.mock("@/lib/server/account/images", async (orig) => ({
  ...(await orig<typeof import("@/lib/server/account/images")>()),
  loadImage: async (id: string) => (id === "foto" ? { data: Buffer.from([1, 2, 3]), contentType: "image/webp" } : null),
}));

const { clearExportKey, createExportKey, EXPORT_KEY_REGEX, exportByKey, getExportKey, portraitByKey } =
  await import("@/lib/server/characters/foundryExport");

const NOT_VALID = { ok: false, status: 404, error: "Enlace no válido o anulado." };

beforeEach(() => {
  db.reset();
  state.writes = [];
  // Solo encuentra el personaje quien pregunta con el dueño o la clave correctos
  db.results["Character.findOne"] = (f: { _id: string; owner?: string; exportKey?: string }) =>
    (f._id === CHAR && (f.owner === OWNER || f.exportKey === KEY) ? { _id: CHAR, owner: OWNER, exportKey: KEY } : null);
  db.results["Character.updateOne"] = (f: { owner?: string }) => ({ matchedCount: f.owner === OWNER ? 1 : 0 });
});

describe("clave del enlace", () => {
  it("el dueño la ve, la crea y cada una es distinta", async () => {
    expect(await getExportKey(OWNER, CHAR)).toEqual({ ok: true, key: KEY });
    const a = await createExportKey(OWNER, CHAR);
    const b = await createExportKey(OWNER, CHAR);
    if (!a.ok || !b.ok) throw new Error("debería crearla");
    expect(a.key).toMatch(EXPORT_KEY_REGEX);
    expect(a.key).not.toBe(b.key);
    expect(db.callsOf("Character", "updateOne")[0]).toEqual([{ _id: CHAR, owner: OWNER }, { $set: { exportKey: a.key } }, { timestamps: false }]);
  });
  it("al abrir la ventana, la ficha antigua se convierte y se guarda, como dice el aviso al director", async () => {
    await getExportKey(OWNER, CHAR);
    expect(state.writes).toEqual([CHAR]);
  });
  it("sin enlace creado, null", async () => {
    db.results["Character.findOne"] = { _id: CHAR };
    expect(await getExportKey(OWNER, CHAR)).toEqual({ ok: true, key: null });
  });
  it("anularla la borra", async () => {
    expect(await clearExportKey(OWNER, CHAR)).toEqual({ ok: true });
    expect(db.callsOf("Character", "updateOne")[0][1]).toEqual({ $unset: { exportKey: "" } });
  });
  it("quien no es el dueño no la ve, ni la crea, ni la anula, aunque vea la ficha", async () => {
    for (const res of [await getExportKey(DM, CHAR), await createExportKey(DM, CHAR), await clearExportKey(DM, CHAR)]) {
      expect(res).toEqual({ ok: false, status: 404, error: "Personaje no encontrado." });
    }
  });
  it("un id mal formado no llega a la base de datos", async () => {
    expect((await getExportKey(OWNER, "x")).ok).toBe(false);
    expect((await clearExportKey(OWNER, "x")).ok).toBe(false);
    expect(db.callsOf("Character", "findOne")).toEqual([]);
    expect(db.callsOf("Character", "updateOne")).toEqual([]);
  });
});

describe("exportByKey", () => {
  it("con la clave correcta da el personaje", async () => {
    const res = await exportByKey(CHAR, KEY, ORIGIN);
    expect(res.ok && res.data.character.name).toBe("Gromar");
  });
  it("una clave que no es texto no llega a la base de datos", async () => {
    expect(await exportByKey(CHAR, { $ne: null }, ORIGIN)).toEqual(NOT_VALID);
    expect(await exportByKey({ $ne: null }, KEY, ORIGIN)).toEqual(NOT_VALID);
    expect(db.callsOf("Character", "findOne")).toEqual([]);
  });
  it("clave errónea y personaje inexistente responden lo mismo", async () => {
    expect(await exportByKey(CHAR, "B".repeat(22), ORIGIN)).toEqual(NOT_VALID);
    expect(await exportByKey("b00000000000000000000009", KEY, ORIGIN)).toEqual(NOT_VALID);
  });
});

describe("portraitByKey", () => {
  const withPortrait = (c: object) => {
    db.results["Character.findOne"] = (f: { exportKey?: string }) => (f.exportKey === KEY ? { _id: CHAR, owner: OWNER, ...c } : null);
  };
  it("el retrato subido", async () => {
    withPortrait({ portraitId: "foto" });
    expect(await portraitByKey(CHAR, KEY)).toEqual({ ok: true, body: new Uint8Array([1, 2, 3]), contentType: "image/webp" });
  });
  it("el retrato del catálogo, leído de public", async () => {
    withPortrait({ presetPortrait: "elf/elf-1.png" });
    const res = await portraitByKey(CHAR, KEY);
    expect(res.ok && res.contentType).toBe("image/png");
  });
  it("sin retrato, o con una ruta que se sale del catálogo: 404", async () => {
    const none = { ok: false, status: 404, error: "Este personaje no tiene retrato." };
    withPortrait({});
    expect(await portraitByKey(CHAR, KEY)).toEqual(none);
    withPortrait({ presetPortrait: "../../.env" });
    expect(await portraitByKey(CHAR, KEY)).toEqual(none);
  });
  it("con una clave errónea: 404 del enlace", async () => {
    withPortrait({ portraitId: "foto" });
    expect(await portraitByKey(CHAR, "B".repeat(22))).toEqual(NOT_VALID);
  });
});
