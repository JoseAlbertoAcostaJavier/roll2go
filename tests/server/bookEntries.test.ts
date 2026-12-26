import { beforeEach, describe, expect, it, vi } from "vitest";
import { monsterForm } from "@/lib/rules/entries/monsterForm";
import { spellForm } from "@/lib/rules/entries/spellForm";
import type { SpellData } from "@/lib/rules/types";

const USER = "a00000000000000000000001";
const BOOK = "b00000000000000000000001";
const ENTRY = "e00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const session = vi.hoisted(() => ({ value: null as { id: string } | null }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("next/cache", () => ({ revalidateTag: vi.fn() }));
vi.mock("@/lib/server/campaigns/campaignApi", () => ({ sessionOf: async () => session.value }));
vi.mock("@/lib/server/rateLimit", () => ({ rateLimit: async () => ({ ok: true }), tooManyRequests: () => new Response(null, { status: 429 }) }));
for (const name of ["Book", "BookEntry", "Campaign", "CampaignImage", "Character"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
const { createEntry, entryForEdit, updateEntry } = await import("@/lib/server/books/entries");
const { revalidateTag } = await import("next/cache");

const ctx = { edition: "2024" } as const;
const fields = (over: object = {}) => ({ ...spellForm.fields(null, ctx), school: "V", ...over });
const form = (entry: object | string) => {
  const fd = new FormData();
  fd.set("entry", typeof entry === "string" ? entry : JSON.stringify(entry));
  return fd;
};
const spell = (over: object = {}) => form({ kind: "spell", name: "Chispa", description: "Texto", fields: fields(), ...over });
const book = { _id: BOOK, owner: USER, systemId: "dnd-2024", edition: "2024" };
const built = spellForm.data(fields({ level: 1 }), null, ctx);
if (!built.ok) throw new Error("datos no válidos");
const data: SpellData = { ...built.data, components: "V, R" };
const updatedAt = new Date(1_700_000_000_000);
const version = updatedAt.getTime();
const mine = { _id: ENTRY, book: BOOK, kind: "spell", key: "spell:chispa|x", name: "Chispa", nameEs: "Chispa", description: "", descriptionEs: "Texto", data, updatedAt };
const imported = { ...mine, name: "Spark", nameEs: "", description: "English", descriptionEs: "", origin: { source: "X", hash: "h" } };
const edit = (doc: { data: SpellData }, over: object = {}, changes: object = {}) =>
  form({ kind: "spell", name: "Chispa", description: "Texto", fields: { ...spellForm.fields(doc.data, ctx), ...changes }, version, ...over });

beforeEach(() => {
  db.reset();
  session.value = { id: USER };
  vi.mocked(revalidateTag).mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.results["Book.findOne"] = book;
  db.results["Book.findById"] = book;
  db.results["Book.find"] = [];
  db.results["BookEntry.countDocuments"] = 0;
  db.results["BookEntry.create"] = { _id: ENTRY };
  db.results["BookEntry.updateOne"] = { matchedCount: 1 };
});

describe("crear", () => {
  it("un conjuro nuevo se guarda en español y con sus datos", async () => {
    const r = await createEntry(USER, BOOK, spell({ name: "  Chispa ", fields: fields({ level: 1, damage: "1d6", damageTypes: ["fire"] }) }));
    expect(r).toMatchObject({ ok: true, id: ENTRY });
    const doc = db.callsOf("BookEntry", "create")[0][0] as Record<string, unknown>;
    expect(doc).toMatchObject({
      book: BOOK, kind: "spell", name: "Chispa", nameEs: "Chispa", nameLower: "chispa", identifier: "chispa", description: "", descriptionEs: "Texto", srd52: false,
      data: { level: 1, school: "V", time: "1 acción", damage: { dice: "1d6" }, tags: ["Daño de fuego"] },
    });
    expect(doc).not.toHaveProperty("origin");
    expect(doc.key).toMatch(/^spell:chispa\|[0-9a-f]{24}$/);
  });

  it("un nombre con signos no rompe la clave", async () => {
    await createEntry(USER, BOOK, spell({ name: "Año: fuego | «¡ya!»" }));
    await createEntry(USER, BOOK, spell({ name: "¿?" }));
    const docs = db.callsOf("BookEntry", "create").map((c) => c[0] as { key: string; name: string });
    expect(docs[0].name).toBe("Año: fuego | «¡ya!»");
    expect(docs[0].key).toMatch(/^spell:ano-fuego-ya\|[0-9a-f]{24}$/);
    expect(docs[1].key).toMatch(/^spell:spell\|[0-9a-f]{24}$/);
  });

  it("solo en un libro propio, sin archivar, de D&D 5.5 y con sitio", async () => {
    db.results["Book.findOne"] = null;
    expect(await createEntry(USER, BOOK, spell())).toMatchObject({ ok: false, status: 404 });
    expect(db.callsOf("Book", "findOne")[0][0]).toEqual({ _id: BOOK, owner: USER });
    expect(await createEntry(USER, "x", spell())).toMatchObject({ ok: false, status: 404 });
    db.results["Book.findOne"] = { ...book, archived: true };
    expect(await createEntry(USER, BOOK, spell())).toMatchObject({ ok: false, status: 400 });
    db.results["Book.findOne"] = { ...book, systemId: "vampiro" };
    expect(await createEntry(USER, BOOK, spell())).toMatchObject({ ok: false, status: 400 });
    db.results["Book.findOne"] = book;
    db.results["BookEntry.countDocuments"] = 3000;
    expect(await createEntry(USER, BOOK, spell())).toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("BookEntry", "create")).toEqual([]);
  });

  it("los errores del nombre, el texto y los campos llegan juntos", async () => {
    expect(await createEntry(USER, BOOK, spell({ name: " ", description: "x".repeat(50_001), fields: fields({ level: 20 }) })))
      .toEqual({ ok: false, status: 400, errors: { name: expect.any(String), description: expect.any(String), level: expect.any(String) } });
    for (const bad of [form("{"), form("null"), form("[]"), new FormData(), spell({ kind: "class" }), spell({ kind: "toString" })])
      expect(await createEntry(USER, BOOK, bad)).toMatchObject({ ok: false, status: 400 });
    expect(db.callsOf("BookEntry", "create")).toEqual([]);
  });
});

describe("editar", () => {
  it("conserva la clave y lo que el formulario no enseña", async () => {
    db.results["BookEntry.findOne"] = mine;
    expect(await updateEntry(USER, BOOK, ENTRY, edit(mine, { name: "Chispazo" }, { level: 2 }))).toEqual({ ok: true });
    const [filter, update] = db.callsOf("BookEntry", "updateOne")[0] as [object, { $set: Record<string, unknown> }];
    expect(filter).toEqual({ _id: ENTRY, book: BOOK, updatedAt });
    expect(update.$set).toMatchObject({ name: "Chispazo", nameEs: "Chispazo", nameLower: "chispazo", data: { level: 2, components: "V, R" } });
    for (const key of ["key", "kind", "identifier", "origin.edited"]) expect(update.$set).not.toHaveProperty([key]);
  });

  it("si ha cambiado mientras tanto, avisa y no escribe encima", async () => {
    const conflict = { ok: false, status: 409, error: "Este elemento ha cambiado mientras lo editabas. Recarga la página." };
    db.results["BookEntry.findOne"] = { ...mine, updatedAt: new Date(version + 5) };
    expect(await updateEntry(USER, BOOK, ENTRY, edit(mine, { name: "Otro" }))).toEqual(conflict);
    expect(db.callsOf("BookEntry", "updateOne")).toEqual([]);
    db.results["BookEntry.findOne"] = mine;
    db.results["BookEntry.updateOne"] = { matchedCount: 0 };
    expect(await updateEntry(USER, BOOK, ENTRY, edit(mine, { name: "Otro" }))).toEqual(conflict);
  });

  it("mientras se importa en el libro no se guarda; si aquello se quedó a medias, sí", async () => {
    db.results["BookEntry.findOne"] = mine;
    db.results["Book.findOne"] = { ...book, importing: new Date() };
    expect(await updateEntry(USER, BOOK, ENTRY, edit(mine, { name: "Otro" }))).toMatchObject({ ok: false, status: 409, error: expect.stringContaining("importando") });
    expect(db.callsOf("BookEntry", "updateOne")).toEqual([]);
    db.results["Book.findOne"] = { ...book, importing: new Date(Date.now() - 10 * 60_000) };
    expect(await updateEntry(USER, BOOK, ENTRY, edit(mine, { name: "Otro" }))).toEqual({ ok: true });
  });

  it("un nombre o un texto importado demasiado largo no impide cambiar otra cosa", async () => {
    const long = { ...imported, name: "x".repeat(130), description: "y".repeat(50_001) };
    db.results["BookEntry.findOne"] = long;
    const over = { name: long.name, description: long.description };
    expect(await updateEntry(USER, BOOK, ENTRY, edit(long, over, { level: 3 }))).toEqual({ ok: true });
    expect(await updateEntry(USER, BOOK, ENTRY, edit(long, { ...over, name: "z".repeat(130) }))).toMatchObject({ ok: false, errors: { name: expect.any(String) } });
  });

  it("lo importado queda marcado y conserva el original en inglés", async () => {
    db.results["BookEntry.findOne"] = imported;
    await updateEntry(USER, BOOK, ENTRY, edit(imported));
    const { $set } = db.callsOf("BookEntry", "updateOne")[0][1] as { $set: Record<string, unknown> };
    expect($set).toMatchObject({ nameEs: "Chispa", nameLower: "chispa", descriptionEs: "Texto", "origin.edited": true });
    expect($set).not.toHaveProperty("name");
    expect($set).not.toHaveProperty("description");
  });

  it("guardar sin cambios no escribe ni marca nada; cambiar solo el nivel no toca los textos", async () => {
    db.results["BookEntry.findOne"] = imported;
    expect(await updateEntry(USER, BOOK, ENTRY, edit(imported, { name: "Spark", description: "English" }))).toEqual({ ok: true });
    expect(db.callsOf("BookEntry", "updateOne")).toEqual([]);
    await updateEntry(USER, BOOK, ENTRY, edit(imported, { name: "Spark", description: "English" }, { level: 3 }));
    const { $set } = db.callsOf("BookEntry", "updateOne")[0][1] as { $set: Record<string, unknown> };
    expect(Object.keys($set).sort()).toEqual(["data", "origin.edited"]);
  });

  it("vaciar el texto de algo importado no hace volver al inglés", async () => {
    db.results["BookEntry.findOne"] = imported;
    await updateEntry(USER, BOOK, ENTRY, edit(imported, { name: "Spark", description: "" }));
    expect(db.callsOf("BookEntry", "updateOne")[0][1]).toEqual({ $set: { description: "", descriptionEs: "", "origin.edited": true } });
  });

  it("los campos para editar; una entrada sin datos se abre vacía; ajena, borrada o de otro tipo, no", async () => {
    db.results["BookEntry.findOne"] = imported;
    expect(await entryForEdit(USER, BOOK, ENTRY)).toEqual({
      id: ENTRY, key: mine.key, kind: "spell", name: "Spark", description: "English", lore: "", version, imported: true, edition: "2024",
      fields: spellForm.fields(data, ctx), images: { portrait: null, image: null },
    });
    db.results["BookEntry.findOne"] = { ...mine, data: {} };
    expect((await entryForEdit(USER, BOOK, ENTRY))?.fields).toEqual(spellForm.fields(null, ctx));
    for (const none of [null, { ...mine, superseded: true }, { ...mine, kind: "class" }]) {
      db.results["BookEntry.findOne"] = none;
      expect(await entryForEdit(USER, BOOK, ENTRY)).toBeNull();
      expect(await updateEntry(USER, BOOK, ENTRY, edit(mine))).toMatchObject({ ok: false, status: 404 });
    }
    db.results["BookEntry.findOne"] = mine;
    db.results["Book.findOne"] = null;
    expect(await entryForEdit(USER, BOOK, ENTRY)).toBeNull();
    expect(await entryForEdit(USER, BOOK, "x")).toBeNull();
  });
});

describe("imágenes de una criatura", () => {
  const monsterFields = { ...monsterForm.fields(null, ctx), size: ["M"], type: "humanoid" };
  const builtMonster = monsterForm.data(monsterFields, null, ctx);
  if (!builtMonster.ok) throw new Error("datos no válidos");
  const orc = { ...mine, kind: "monster", key: "monster:orco|x", name: "Orco", nameEs: "Orco", data: builtMonster.data, portraitId: "p1", imageId: "i1" };
  const png = () => new File([Buffer.from("89504e470d0a1a0a0000000d49484452", "hex")], "a.png", { type: "image/png" });
  const orcForm = (extra: Record<string, string | File> = {}, over: object = {}) => {
    const fd = form({ kind: "monster", name: "Orco", description: "Texto", fields: monsterFields, version, ...over });
    for (const [k, v] of Object.entries(extra)) fd.set(k, v);
    return fd;
  };
  const dropped = () => db.callsOf("CampaignImage", "deleteOne").map((c) => (c[0] as { _id: unknown })._id);
  beforeEach(() => {
    db.results["BookEntry.findOne"] = orc;
    let n = 0;
    db.results["CampaignImage.create"] = () => ({ _id: `new${++n}` });
  });

  it("al crear se guardan las dos, y si falla no quedan sueltas", async () => {
    await createEntry(USER, BOOK, orcForm({ portrait: png(), image: png() }));
    expect(db.callsOf("BookEntry", "create")[0][0]).toMatchObject({ portraitId: "new1", imageId: "new2" });
    expect(dropped()).toEqual([]);
    db.results["BookEntry.create"] = () => { throw new Error("sin base de datos"); };
    expect(await createEntry(USER, BOOK, orcForm({ portrait: png() }))).toMatchObject({ ok: false, status: 500 });
    expect(dropped()).toEqual(["new3"]);
  });

  it("al cambiar una se borra la anterior, y quitarla la borra", async () => {
    expect(await updateEntry(USER, BOOK, ENTRY, orcForm({ portrait: png(), removeImage: "true" }))).toEqual({ ok: true });
    expect(db.callsOf("BookEntry", "updateOne")[0][1]).toEqual({ $set: { portraitId: "new1" }, $unset: { imageId: "" } });
    expect(dropped()).toEqual(["p1", "i1"]);
  });

  it("con un conflicto se tira la nueva y se conserva la de antes", async () => {
    db.results["BookEntry.updateOne"] = { matchedCount: 0 };
    expect(await updateEntry(USER, BOOK, ENTRY, orcForm({ portrait: png() }))).toMatchObject({ ok: false, status: 409 });
    expect(dropped()).toEqual(["new1"]);
  });

  it("un archivo que no es una imagen da error en su campo y no guarda nada", async () => {
    const bad = new File(["hola"], "a.png", { type: "image/png" });
    expect(await updateEntry(USER, BOOK, ENTRY, orcForm({ portrait: bad, image: png() }))).toMatchObject({ ok: false, status: 400, errors: { portrait: expect.any(String) } });
    expect(await createEntry(USER, BOOK, orcForm({ image: bad }))).toMatchObject({ ok: false, status: 400, errors: { image: expect.any(String) } });
    expect(db.callsOf("CampaignImage", "create")).toEqual([]);
  });

  it("un conjuro no lleva imágenes", async () => {
    const fd = spell();
    fd.set("portrait", png());
    await createEntry(USER, BOOK, fd);
    expect(db.callsOf("BookEntry", "create")[0][0]).not.toHaveProperty("portraitId");
    expect(db.callsOf("CampaignImage", "create")).toEqual([]);
  });
});

describe("rutas", async () => {
  const collection = await import("@/app/api/books/[id]/entries/route");
  const single = await import("@/app/api/books/[id]/entries/[entryId]/route");
  const usage = await import("@/app/api/books/[id]/entries/[entryId]/usage/route");
  const params = { params: Promise.resolve({ id: BOOK, entryId: ENTRY }) };
  const req = (body: BodyInit | null, method = "POST") => new Request("http://x", { method, body }) as never;

  it("crear y editar devuelven sus errores y avisan a la caché", async () => {
    expect((await collection.POST(req(spell()), params)).status).toBe(201);
    expect(revalidateTag).toHaveBeenCalledWith(`book:${BOOK}`, { expire: 0 });
    expect((await collection.POST(req("no es un formulario"), params)).status).toBe(400);
    const bad = await collection.POST(req(spell({ name: "" })), params);
    expect([bad.status, Object.keys((await bad.json()).errors)]).toEqual([400, ["name"]]);
    db.results["BookEntry.findOne"] = mine;
    expect((await single.PUT(req(edit(mine, { name: "Otro" }), "PUT"), params)).status).toBe(200);
  });

  it("sin sesión, 401", async () => {
    session.value = null;
    expect((await collection.POST(req(spell()), params)).status).toBe(401);
    expect((await single.PUT(req(spell(), "PUT"), params)).status).toBe(401);
    expect((await usage.GET(req(null, "GET"), params)).status).toBe(401);
  });

  it("el uso, solo para su dueño", async () => {
    db.results["BookEntry.find"] = [mine];
    db.results["Character.find"] = [];
    const r = await usage.GET(req(null, "GET"), params);
    expect([r.status, await r.json()]).toEqual([200, { characters: 0, dependents: 0 }]);
    db.results["Book.findById"] = { ...book, owner: "otro", visibility: "public" };
    expect((await usage.GET(req(null, "GET"), params)).status).toBe(404);
  });
});
