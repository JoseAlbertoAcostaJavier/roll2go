import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "a00000000000000000000001";
const BOOK = "b00000000000000000000001";
const CLASS = "e00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Book", "BookEntry", "Campaign", "CampaignImage", "Character"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}

const { charactersUsing, entryUsage, removeBook, removeBookEntry, restoreBook } = await import("@/lib/server/books/bookUsage");

const character = (...keys: string[]) => ({ sheet: { version: 2, levels: keys.map((key) => ({ class: { ref: { book: BOOK, key } } })) } });
const other = { sheet: { version: 2, species: { ref: { book: "otro", key: "species:x" } } } };

beforeEach(() => {
  db.reset();
  db.results["Character.find"] = [other, {}];
  db.results["BookEntry.countDocuments"] = 0;
});

describe("charactersUsing", () => {
  it("cuenta personajes, no usos; con `keys`, solo los que usan esas entradas", async () => {
    db.results["Character.find"] = [character("class:a", "class:b"), character("class:b"), other, {}];
    expect(await charactersUsing(BOOK)).toBe(2);
    expect(await charactersUsing(BOOK, ["class:a"])).toBe(1);
    expect(await charactersUsing(BOOK, ["class:c"])).toBe(0);
  });
});

describe("removeBook", () => {
  it("si nadie lo usa, se borra con sus entradas y su imagen, y sale de las campañas", async () => {
    db.results["Book.findById"] = { _id: BOOK, imageId: "img" };
    expect(await removeBook(BOOK)).toEqual({ ok: true, archived: false, characters: 0, dependents: 0 });
    expect(db.callsOf("Campaign", "updateMany")).toEqual([[
      { $or: [{ sharedBooks: BOOK }, { allowedBooks: BOOK }] }, { $pull: { sharedBooks: BOOK, allowedBooks: BOOK } },
    ]]);
    expect(db.callsOf("BookEntry", "deleteMany")).toEqual([[{ book: BOOK }]]);
    expect(db.callsOf("Book", "deleteOne")).toEqual([[{ _id: BOOK }]]);
    expect(db.callsOf("CampaignImage", "deleteOne")).toEqual([[{ _id: "img" }]]);
  });

  it("las imágenes de sus criaturas también se borran", async () => {
    db.results["BookEntry.find"] = [{ portraitId: "p1", imageId: "i1" }, { imageId: "i2" }];
    await removeBook(BOOK);
    expect(db.callsOf("CampaignImage", "deleteMany")).toEqual([[{ _id: { $in: ["p1", "i1", "i2"] } }]]);
  });

  it("si lo usa algún personaje, se archiva y no se borra nada", async () => {
    db.results["Character.find"] = [character("class:a")];
    expect(await removeBook(BOOK)).toEqual({ ok: true, archived: true, characters: 1, dependents: 0 });
    expect(db.callsOf("Book", "updateOne")).toEqual([[{ _id: BOOK }, { $set: { archived: true } }]]);
    expect(db.callsOf("Campaign", "updateMany")).toHaveLength(1);
    expect([...db.callsOf("BookEntry", "deleteMany"), ...db.callsOf("Book", "deleteOne"), ...db.callsOf("CampaignImage", "deleteOne")]).toEqual([]);
  });

  it("si otro libro depende de él, se archiva", async () => {
    db.results["BookEntry.countDocuments"] = 2;
    expect(await removeBook(BOOK)).toEqual({ ok: true, archived: true, characters: 0, dependents: 2 });
    expect(db.callsOf("BookEntry", "countDocuments")).toEqual([[{ "parent.book": BOOK, book: { $ne: BOOK } }]]);
    expect(db.callsOf("Book", "deleteOne")).toEqual([]);
  });

  it("si se confirmó archivarlo, se archiva aunque mientras tanto haya dejado de usarse", async () => {
    expect(await removeBook(BOOK, { archive: true })).toEqual({ ok: true, archived: true, characters: 0, dependents: 0 });
    expect([...db.callsOf("BookEntry", "deleteMany"), ...db.callsOf("Book", "deleteOne")]).toEqual([]);
  });

  it("deja de ofrecerse antes de contar: quien lo empiece a usar mientras tanto no lo pierde", async () => {
    let offered: boolean | null = null;
    db.results["Character.find"] = () => {
      offered = db.callsOf("Book", "updateOne").length === 0 || db.callsOf("Campaign", "updateMany").length === 0;
      return [];
    };
    await removeBook(BOOK);
    expect(offered).toBe(false);
  });

  it("recuperarlo: solo su dueño y solo si está archivado", async () => {
    db.results["Book.updateOne"] = { matchedCount: 1 };
    expect(await restoreBook(USER, BOOK)).toBe(true);
    expect(db.callsOf("Book", "updateOne")).toEqual([[{ _id: BOOK, owner: USER, archived: true }, { $set: { archived: false } }]]);
    db.results["Book.updateOne"] = { matchedCount: 0 };
    expect(await restoreBook(USER, BOOK)).toBe(false);
    expect(await restoreBook(USER, "x")).toBe(false);
  });
});

describe("removeBookEntry", () => {
  // Clase → subclase → rasgo de la subclase; y un conjuro suelto
  const entries = [
    { _id: CLASS, key: "class:a" },
    { _id: "e2", key: "subclass:b", parent: { book: BOOK, key: "class:a" } },
    { _id: "e3", key: "subclassFeature:c", parent: { book: BOOK, key: "subclass:b" } },
    { _id: "e4", key: "spell:d" },
  ];
  beforeEach(() => {
    db.results["BookEntry.find"] = entries;
  });

  it("sin uso, se borran ella y todo lo que depende de ella", async () => {
    expect(await removeBookEntry(BOOK, CLASS)).toEqual({ ok: true, superseded: false, characters: 0, dependents: 0 });
    expect(db.callsOf("BookEntry", "deleteMany")).toEqual([[{ book: BOOK, key: { $in: ["class:a", "subclass:b", "subclassFeature:c"] } }]]);
  });

  it("si se usa ella o algo que depende de ella, deja de ofrecerse sin borrarse", async () => {
    db.results["Character.find"] = [character("subclassFeature:c")];
    expect(await removeBookEntry(BOOK, CLASS)).toEqual({ ok: true, superseded: true, characters: 1, dependents: 0 });
    expect(db.callsOf("BookEntry", "updateMany")).toEqual([[
      { book: BOOK, key: { $in: ["class:a", "subclass:b", "subclassFeature:c"] } }, { $set: { superseded: true } },
    ]]);
    expect(db.callsOf("BookEntry", "deleteMany")).toEqual([]);
  });

  it("borrar un rasgo de una clase en uso cuenta a quien usa la clase", async () => {
    db.results["Character.find"] = [character("class:a")];
    expect(await removeBookEntry(BOOK, "e3")).toEqual({ ok: true, superseded: true, characters: 1, dependents: 0 });
    expect(db.callsOf("BookEntry", "updateMany")).toEqual([[{ book: BOOK, key: { $in: ["subclassFeature:c"] } }, { $set: { superseded: true } }]]);
  });

  it("si la cita un trasfondo o una clase del mismo libro, deja de ofrecerse sin borrarse", async () => {
    const cites = (over: object) => [{ _id: "e5", key: "feat:f" }, { _id: "e6", key: "item:i" }, { _id: "e7", key: "background:g", data: { feat: null, equipment: { A: [{ value: 0 }] }, ...over } }];
    const ref = (key: string, book = BOOK) => ({ book, key });
    db.results["BookEntry.find"] = cites({ feat: ref("feat:f") });
    expect(await removeBookEntry(BOOK, "e5")).toEqual({ ok: true, superseded: true, characters: 0, dependents: 1 });
    db.results["BookEntry.find"] = cites({ equipment: { A: [{ value: 0 }, { ref: ref("item:i") }] } });
    expect(await entryUsage(BOOK, "e6")).toEqual({ characters: 0, dependents: 1 });
    expect(await entryUsage(BOOK, "e5")).toEqual({ characters: 0, dependents: 0 });
    db.results["BookEntry.find"] = cites({ feat: ref("feat:f", "otro") });
    expect(await entryUsage(BOOK, "e5")).toEqual({ characters: 0, dependents: 0 });
  });

  it("un conjuro que concede una subclase, u otra referencia de cualquier parte de los datos, tampoco se borra", async () => {
    const ref = { book: BOOK, key: "spell:d" };
    for (const data of [{ spells: [{ level: 3, refs: [ref] }] }, { contents: [{ ref, quantity: 1 }] }, { options: { a: { b: [ref] } } }]) {
      db.results["BookEntry.find"] = [...entries, { _id: "e8", key: "subclass:z", data }];
      expect(await entryUsage(BOOK, "e4")).toEqual({ characters: 0, dependents: 1 });
    }
  });

  it("cuenta también lo que lo cita desde los otros libros de su autor", async () => {
    const OTHER = "b00000000000000000000002";
    db.results["Book.findById"] = { _id: BOOK, owner: USER };
    db.results["Book.find"] = [{ _id: OTHER }];
    db.results["BookEntry.find"] = (filter: { book: unknown }) => (filter.book === BOOK ? entries : [
      { key: "subclass:z", data: { spells: [{ book: BOOK, key: "spell:d" }] } }, { key: "subclass:y", data: { spells: [{ book: OTHER, key: "spell:d" }] } },
      // Cuelga de su clase: ya la cuenta `countDocuments`
      { key: "subclass:x", parent: { book: BOOK, key: "class:a" }, data: { spells: [{ book: BOOK, key: "class:a" }] } },
    ]);
    expect(await removeBookEntry(BOOK, "e4")).toEqual({ ok: true, superseded: true, characters: 0, dependents: 1 });
    expect(await entryUsage(BOOK, CLASS)).toEqual({ characters: 0, dependents: 0 });
    expect(await removeBook(BOOK)).toMatchObject({ archived: true, dependents: 1 });
    expect(db.callsOf("Book", "find")[0]).toEqual([{ owner: USER, _id: { $ne: BOOK } }]);
  });

  it("si otro libro depende de la entrada, no se borra", async () => {
    db.results["BookEntry.countDocuments"] = 1;
    expect(await removeBookEntry(BOOK, CLASS)).toEqual({ ok: true, superseded: true, characters: 0, dependents: 1 });
    expect(db.callsOf("BookEntry", "countDocuments")).toEqual([[
      { "parent.book": BOOK, "parent.key": { $in: ["class:a", "subclass:b", "subclassFeature:c"] }, book: { $ne: BOOK } },
    ]]);
  });

  it("una entrada de otro libro no existe", async () => {
    expect(await removeBookEntry(BOOK, "e99")).toBeNull();
    expect(db.callsOf("BookEntry", "deleteMany")).toEqual([]);
  });

  it("contar el uso no escribe nada y da lo mismo que borrar", async () => {
    db.results["Character.find"] = [character("class:a")];
    db.results["BookEntry.countDocuments"] = 2;
    expect(await entryUsage(BOOK, "e3")).toEqual({ characters: 1, dependents: 2 });
    expect(await entryUsage(BOOK, "e4")).toEqual({ characters: 0, dependents: 2 });
    expect(await entryUsage(BOOK, "e99")).toBeNull();
    expect([...db.callsOf("BookEntry", "updateMany"), ...db.callsOf("BookEntry", "deleteMany")]).toEqual([]);
  });

  it("al borrarse se van sus imágenes; si solo deja de ofrecerse, se quedan", async () => {
    db.results["BookEntry.find"] = [{ _id: "m1", key: "monster:x", portraitId: "p1", imageId: "i1" }, { _id: "m2", key: "monster:y", imageId: "i2" }];
    await removeBookEntry(BOOK, "m1");
    expect(db.callsOf("CampaignImage", "deleteMany")).toEqual([[{ _id: { $in: ["p1", "i1"] } }]]);
    db.results["Character.find"] = [character("monster:y")];
    await removeBookEntry(BOOK, "m2");
    expect(db.callsOf("CampaignImage", "deleteMany")).toHaveLength(1);
  });
});
