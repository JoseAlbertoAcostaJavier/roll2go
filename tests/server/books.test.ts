import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "a00000000000000000000001";
const BOOK = "b00000000000000000000001";
const ENTRY = "e00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Book", "BookEntry", "Notification", "Campaign", "CampaignImage", "User"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}

const books = await import("@/lib/server/books/books");
const notifications = await import("@/lib/server/notifications/notifications");

beforeEach(() => {
  db.reset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("libros propios", () => {
  const form = (over: Record<string, string | File> = {}) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ name: "Mío", systemId: "dnd-2024", description: "", visibility: "private", edition: "2024", ...over })) fd.set(k, v);
    return fd;
  };
  const PNG = new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0])], "x.png");
  const stored = { _id: BOOK, owner: USER, systemId: "dnd-2024", edition: "2024", visibility: "private", imports: [] };

  it("no se pasa del máximo de libros por usuario", async () => {
    db.results["Book.countDocuments"] = 50;
    expect(await books.createBook(USER, form())).toEqual({ ok: false, status: 400, error: "Has alcanzado el máximo de 50 libros." });
  });

  it("un libro nuevo guarda su acceso y su edición, con licencia propia", async () => {
    db.results["Book.countDocuments"] = 0;
    db.results["Book.create"] = { _id: BOOK };
    expect(await books.createBook(USER, form({ visibility: "link", edition: "2014" }))).toEqual({ ok: true, id: BOOK });
    expect(db.callsOf("Book", "create")[0][0]).toMatchObject({ owner: USER, visibility: "link", edition: "2014", license: { type: "own" } });
  });

  it("con errores no guarda nada", async () => {
    db.results["Book.countDocuments"] = 0;
    expect(await books.createBook(USER, form({ name: "", image: PNG }))).toMatchObject({ ok: false, status: 400, errors: { name: expect.any(String) } });
    expect(db.callsOf("CampaignImage", "create")).toEqual([]);
    expect(db.callsOf("Book", "create")).toEqual([]);
  });

  it("si falla el guardado, la imagen recién subida no se queda huérfana", async () => {
    db.results["Book.countDocuments"] = 0;
    db.results["CampaignImage.create"] = { _id: "img1" };
    db.results["Book.create"] = () => { throw new Error("caída"); };
    expect(await books.createBook(USER, form({ image: PNG }))).toMatchObject({ ok: false, status: 500 });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: "img1" }]]);
  });

  it("al cambiar la imagen, la anterior se borra solo si se ha guardado", async () => {
    db.results["Book.findOne"] = { ...stored, imageId: "vieja" };
    db.results["CampaignImage.create"] = { _id: "nueva" };
    db.results["Book.updateOne"] = { matchedCount: 1 };
    expect(await books.updateBook(USER, BOOK, form({ image: PNG }))).toEqual({ ok: true });
    expect(db.callsOf("Book", "updateOne")[0][1]).toMatchObject({ $set: { imageId: "nueva" } });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: "vieja" }]]);

    db.results["Book.updateOne"] = () => { throw new Error("caída"); };
    await books.updateBook(USER, BOOK, form({ image: PNG }));
    expect(db.callsOf("CampaignImage", "deleteOne").slice(1)).toEqual([[{ _id: "nueva" }]]);
  });

  it("quitar la imagen", async () => {
    db.results["Book.findOne"] = { ...stored, imageId: "vieja" };
    db.results["Book.updateOne"] = { matchedCount: 1 };
    await books.updateBook(USER, BOOK, form({ removeImage: "true" }));
    expect(db.callsOf("Book", "updateOne")[0][1]).toMatchObject({ $unset: { imageId: "" } });
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: "vieja" }]]);
  });

  it("solo edita su dueño, y uno importado no deja de ser privado", async () => {
    db.results["Book.findOne"] = null;
    expect(await books.updateBook(USER, BOOK, form())).toMatchObject({ ok: false, status: 404 });
    expect(db.callsOf("Book", "findOne")[0][0]).toEqual({ _id: BOOK, owner: USER });
    db.results["Book.findOne"] = { ...stored, imports: [{ source: "X" }] };
    expect(await books.updateBook(USER, BOOK, form({ visibility: "public" }))).toMatchObject({ ok: false, errors: { visibility: expect.any(String) } });
    // La condición viaja también en la escritura, por si se importa algo a la vez
    db.results["Book.findOne"] = stored;
    db.results["Book.updateOne"] = { matchedCount: 0 };
    expect(await books.updateBook(USER, BOOK, form({ visibility: "public" }))).toMatchObject({ ok: false, status: 409 });
    expect(db.callsOf("Book", "updateOne")[0][0]).toEqual({ _id: BOOK, owner: USER, "imports.0": { $exists: false } });
  });

  it("la clave de una entrada nueva lleva el tipo y el nombre normalizado", async () => {
    db.results["BookEntry.countDocuments"] = 0;
    db.results["BookEntry.create"] = { _id: ENTRY };
    expect(await books.createBookEntry(BOOK, { kind: "spell", name: "Bola de Fuego", description: "" })).toEqual({
      ok: true, id: ENTRY,
    });
    const doc = db.callsOf("BookEntry", "create")[0][0] as { key: string; nameLower: string };
    expect(doc.key).toMatch(/^spell:bola-de-fuego\|[0-9a-f]{24}$/);
    expect(doc.nameLower).toBe("bola de fuego");
  });

  it("buscar entradas por tipo y prefijo; editar una de otro libro no hace nada", async () => {
    db.results["BookEntry.find"] = [];
    await books.listBookEntries(BOOK, "spell", "Bola");
    expect(db.callsOf("BookEntry", "find")[0][0]).toEqual({ book: BOOK, kind: "spell", nameLower: { $regex: "^bola" } });
    db.results["BookEntry.updateOne"] = { matchedCount: 0 };
    expect(await books.updateBookEntry(BOOK, ENTRY, { name: "Otro" })).toBe(false);
    expect(await books.getBookEntry(BOOK, "x")).toBeNull();
  });

  it("cambiar una entrada importada la marca como editada; una hecha a mano no gana origen", async () => {
    db.results["BookEntry.updateOne"] = (f: { origin?: unknown }) => ({ matchedCount: f.origin ? 1 : 0 });
    expect(await books.updateBookEntry(BOOK, ENTRY, { description: "mía" })).toBe(true);
    expect(db.callsOf("BookEntry", "updateOne")).toEqual([[{ _id: ENTRY, book: BOOK, origin: { $exists: true } }, { $set: { description: "mía", "origin.edited": true } }]]);
    db.results["BookEntry.updateOne"] = (f: { origin?: unknown }) => ({ matchedCount: f.origin ? 0 : 1 });
    expect(await books.updateBookEntry(BOOK, ENTRY, { description: "mía" })).toBe(true);
    expect(db.callsOf("BookEntry", "updateOne").at(-1)).toEqual([{ _id: ENTRY, book: BOOK }, { $set: { description: "mía" } }]);
  });
});

describe("notificaciones", () => {
  it("con límite 0 solo da el contador", async () => {
    db.results["Notification.countDocuments"] = 3;
    expect(await notifications.listNotifications(USER, 0)).toEqual({ unread: 3 });
  });

  it("cada aviso lleva su texto, su enlace y quién lo provocó", async () => {
    db.results["Notification.countDocuments"] = 1;
    db.results["Notification.find"] = [
      { _id: "n1", type: "friend_request", actor: "a2", read: false, createdAt: new Date(0) },
    ];
    db.results["User.find"] = [{ _id: "a2", username: "luis", displayName: "", avatarId: null }];
    db.results["Campaign.find"] = [];
    const r = await notifications.listNotifications(USER, 10);
    expect(r.items?.[0]).toMatchObject({
      id: "n1", read: false, createdAt: new Date(0).toISOString(), actor: { username: "luis", displayName: "luis", avatarUrl: null },
    });
    expect(r.items?.[0].text).toBeTypeOf("string");
  });

  it("marcar o borrar solo con { all: true } o un id válido", async () => {
    const bad = { ok: false, status: 400, error: "Petición no válida." };
    expect(await notifications.markNotificationsRead(USER, { id: "x" })).toEqual(bad);
    expect(await notifications.deleteNotifications(USER, null)).toEqual(bad);
    expect(await notifications.deleteNotifications(USER, { all: true })).toEqual({ ok: true });
    expect(db.callsOf("Notification", "deleteMany")[0][0]).toEqual({ user: USER });
    expect(await notifications.markNotificationsRead(USER, { id: ENTRY })).toEqual({ ok: true });
    expect(db.callsOf("Notification", "updateOne")[0][0]).toEqual({ _id: ENTRY, user: USER });
  });
});
