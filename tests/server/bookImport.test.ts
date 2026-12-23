import { beforeEach, describe, expect, it, vi } from "vitest";

const USER = "a00000000000000000000001";
const DEST = "b00000000000000000000001";
const PHB = "b00000000000000000000002";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const revalidated = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({ revalidateTag: (tag: string) => revalidated.push(tag) }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Book", "BookEntry"]) vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
vi.doMock("@/lib/models/ImportBase", () => ({ ImportBase: db.model("ImportBase"), ImportSource: db.model("ImportSource") }));

const collection = vi.hoisted(() => ({ hash: "h1", deps: [] as unknown[] }));
vi.mock("@/lib/server/books/collection", () => ({
  openBrew: async (path: string) => (path === "homebrew:spell/Ana; Casa.json"
    ? { ok: true, brew: file(), fileName: "Ana; Casa.json", hash: collection.hash, updatedAt: 200 } : { ok: false, status: 404, error: "No está en la colección." }),
  loadDependencies: async () => collection.deps,
  listCollection: async () => ({ items: [{ path: "official:XPHB" }, { path: "homebrew:spell/Ana; Casa.json" }], communityDown: false }),
}));

const { analyzeImport, importCollection, saveImport } = await import("@/lib/server/books/bookImport");

function spell(name: string, over: object = {}) { return {
  name, source: "CASA", page: 1, level: 1, school: "V", time: [{ number: 1, unit: "action" }], range: { type: "point", distance: { type: "self" } },
  components: { v: true }, duration: [{ type: "instant" }], entries: ["Texto."], classes: { fromClassList: [{ name: "Wizard", source: "XPHB" }] }, ...over,
}; }
function file(over: object = {}) { return {
  _meta: { sources: [{ json: "CASA", full: "Libro de la Casa", authors: ["Ana"], url: "https://ejemplo.org/casa" }], edition: "one" },
  spell: [spell("Uno"), spell("Dos")], ...over,
}; }
const form = (brew: unknown, fields: Record<string, string> = {}) => {
  const fd = new FormData();
  fd.set("file", new File([JSON.stringify(brew)], "Ana; Casa.json"));
  for (const [k, v] of Object.entries(fields)) fd.set(k, v);
  return fd;
};
type Stored = { key: string; superseded?: boolean; origin?: object; parent?: { key: string } };
type Filter = { book?: unknown; key?: { $in: string[] } };
let mine: Stored[] = [];
let official: string[] = [];
const dest = (over: object = {}) => ({ _id: DEST, owner: USER, systemId: "dnd-2024", name: "Mío", edition: "2024", visibility: "private", imports: [], ...over });
const WRITES = ["create", "updateOne", "updateMany", "bulkWrite", "deleteOne", "deleteMany", "insertMany"];
const writes = () => ["Book", "BookEntry"].flatMap((m) => WRITES.flatMap((op) => db.callsOf(m, op)));

beforeEach(() => {
  db.reset();
  mine = [];
  official = [];
  revalidated.length = 0;
  collection.hash = "h1";
  collection.deps = [];
  vi.spyOn(console, "error").mockImplementation(() => {});
  db.results["Book.find"] = (f: { $or?: unknown; owner?: unknown }) => (f.owner === USER ? [dest()] : f.owner === null ? [{ _id: PHB }] : [{ _id: PHB, key: "XPHB" }, dest()]);
  db.results["Book.findOne"] = dest();
  db.results["BookEntry.find"] = (f: Filter) => (f.book === DEST ? mine
    : official.filter((k) => f.key?.$in.includes(k)).map((key) => ({ book: PHB, key })));
});

describe("analyzeImport", () => {
  const analyze = async (brew: unknown, fields?: Record<string, string>) => {
    const r = await analyzeImport(USER, form(brew, fields));
    if (!r.ok) throw new Error(r.error);
    return r.preview;
  };

  it("cuenta lo que trae, sin escribir nada", async () => {
    const p = await analyze(file({ table: [{ name: "t", source: "CASA" }] }));
    expect(p).toMatchObject({
      fileName: "Ana; Casa.json", edition: "2024", officialSource: null, sources: [{ id: "CASA", authors: ["Ana"] }],
      books: [{ id: DEST, name: "Mío", edition: "2024", visibility: "private" }], ignored: [{ label: "Tablas", count: 1 }],
    });
    expect(p.units.map((u) => [u.name, u.state, u.checked])).toEqual([["Dos", "new", true], ["Uno", "new", true]]);
    expect(writes()).toEqual([]);
  });

  it("solo deja elegir un libro propio, sin archivar y de este sistema", async () => {
    db.results["Book.findOne"] = null;
    expect(await analyzeImport(USER, form(file(), { bookId: DEST }))).toEqual({ ok: false, status: 404, error: "Libro no encontrado." });
    expect(db.callsOf("Book", "findOne")[0][0]).toEqual({ _id: DEST, owner: USER, systemId: "dnd-2024", archived: { $ne: true } });
    expect(await analyzeImport(USER, form(file(), { bookId: "x" }))).toMatchObject({ status: 404 });
  });

  it("un libro de otra edición no sirve", async () => {
    db.results["Book.findOne"] = dest({ edition: "2014" });
    expect(await analyzeImport(USER, form(file(), { bookId: DEST }))).toMatchObject({ status: 400, error: expect.stringContaining("2014") });
    // Si el archivo no lo dice, vale
    expect(await analyzeImport(USER, form(file({ _meta: { sources: [{ json: "CASA" }] } }), { bookId: DEST }))).toMatchObject({ ok: true });
  });

  it("sin nada que importar lo dice", async () => {
    expect(await analyzeImport(USER, form({ table: [{ name: "x", source: "CASA" }] }))).toMatchObject({ status: 400, error: expect.stringContaining("nada que") });
  });

  it("avisa si es de un libro oficial", async () => {
    db.results["ImportSource.findOne"] = { source: "CASA", name: "Manual de la Casa" };
    expect((await analyze(file())).officialSource).toBe("Manual de la Casa");
  });

  it("lo que ya está en un libro por defecto sale sin marcar", async () => {
    official = ["spell:uno|casa"];
    const uno = (await analyze(file())).units.find((u) => u.name === "Uno")!;
    expect([uno.checked, uno.state, uno.notes]).toEqual([false, "new", ["Ya está en Roll2Go."]]);
  });

  it("lo que se dejó sin marcar la otra vez vuelve sin marcar", async () => {
    db.results["Book.findOne"] = dest({ imports: [{ source: "casa", skipped: ["spell:uno|casa"] }] });
    expect((await analyze(file(), { bookId: DEST })).units.map((u) => [u.name, u.checked])).toEqual([["Dos", true], ["Uno", false]]);
  });

  it("dice qué subclases necesitan la clase del archivo, y no las marca si ella no lo está", async () => {
    const withClass = {
      class: [{ name: "Vigía", source: "CASA", hd: { number: 1, faces: 10 }, proficiency: ["str", "con"], startingProficiencies: {}, classFeatures: [], subclassTitle: "Senda" }],
      subclass: [{ name: "Escudo", shortName: "Escudo", source: "CASA", className: "Vigía", classSource: "CASA", subclassFeatures: [] }],
    };
    const sub = async () => (await analyze(withClass, { bookId: DEST })).units.find((u) => u.kind === "subclass")!;
    expect(await sub()).toMatchObject({ needsParent: true, checked: true });
    db.results["Book.findOne"] = dest({ imports: [{ source: "CASA", skipped: ["class:vigía|casa"] }] });
    expect(await sub()).toMatchObject({ needsParent: true, checked: false });
    mine = [{ key: "class:vigía|casa", origin: { source: "CASA", hash: "x" } }];
    expect(await sub()).toMatchObject({ needsParent: false, checked: true });
  });

  it("una subclase sin su clase sale bloqueada, con el motivo", async () => {
    const p = await analyze({ subclass: [{ name: "Escudo", shortName: "Escudo", source: "CASA", className: "Vigía", classSource: "CASA", subclassFeatures: [] }] });
    expect(p.units[0]).toMatchObject({ state: "blocked", checked: false, reason: expect.stringContaining("clase") });
  });
});

describe("saveImport", () => {
  const ALL = JSON.stringify(["spell:uno|casa", "spell:dos|casa"]);
  const save = (brew: unknown, fields: Record<string, string> = {}) => saveImport(USER, form(brew, { edition: "2024", selected: ALL, ...fields }));
  const intoMine = (brew: unknown, fields: Record<string, string> = {}) => save(brew, { bookId: DEST, ...fields });
  type Op = { updateOne: { filter: { book: string; key: string }; update: { $set: Record<string, unknown>; $unset: object }; upsert: boolean } };
  const ops = () => db.callsOf("BookEntry", "bulkWrite").flatMap(([o]) => o as Op[]);
  const bookUpdates = () => db.callsOf("Book", "updateOne") as [Record<string, unknown>, { $set: Record<string, unknown>; $unset?: object }][];

  beforeEach(() => {
    db.results["Book.countDocuments"] = 0;
    db.results["Book.create"] = { _id: DEST };
    db.results["Book.updateOne"] = { matchedCount: 1 };
    db.results["Book.findOne"] = (f: { _id?: string }) => (f._id ? dest() : null);
  });

  it("un libro nuevo es privado, con sus autores y su enlace", async () => {
    expect(await save(file())).toEqual({ ok: true, id: DEST, written: 2, replaced: 0 });
    expect(db.callsOf("Book", "create")[0][0]).toMatchObject({
      owner: USER, systemId: "dnd-2024", name: "Libro de la Casa", edition: "2024", visibility: "private",
      license: { type: "own", attribution: "Ana", sourceUrl: "https://ejemplo.org/casa" },
      imports: [{ source: "CASA", name: "Libro de la Casa", authors: ["Ana"], fileName: "Ana; Casa.json", complete: false }],
    });
    expect(ops().map((o) => o.updateOne.filter)).toEqual([{ book: DEST, key: "spell:uno|casa" }, { book: DEST, key: "spell:dos|casa" }]);
    expect(ops()[0].updateOne).toMatchObject({ upsert: true, update: { $set: { name: "Uno", nameEs: "", nameLower: "uno", origin: { source: "CASA", hash: expect.any(String) } } } });
    expect(bookUpdates().at(-1)).toMatchObject([{ _id: DEST, owner: USER }, { $set: { imports: [{ source: "CASA", complete: true, skipped: [] }] }, $unset: { importing: "" } }]);
    expect(revalidated).toEqual([`book:${DEST}`]);
  });

  it("un enlace que no es de una web no se guarda", async () => {
    await save(file({ _meta: { sources: [{ json: "CASA", full: "Casa", url: "javascript:alert(1)" }] } }), { name: "Otro nombre" });
    expect(db.callsOf("Book", "create")[0][0]).toMatchObject({ name: "Otro nombre", license: { sourceUrl: "", attribution: "" }, imports: [{ url: "" }] });
  });

  it("pide un nombre y una edición válidos, y respeta el máximo de libros", async () => {
    expect(await save(file(), { name: "x".repeat(121) })).toMatchObject({ ok: false, errors: { name: expect.any(String) } });
    expect(await save(file(), { edition: "1999" })).toMatchObject({ ok: false, errors: { edition: expect.any(String) } });
    db.results["Book.countDocuments"] = 50;
    expect(await save(file())).toMatchObject({ ok: false, error: expect.stringContaining("50 libros") });
    expect(writes()).toEqual([]);
  });

  it("nada se escribe fuera del libro de destino", async () => {
    mine = [{ key: "spell:viejo|casa", origin: { source: "CASA", hash: "x" } }];
    official = ["class:wizard|xphb"];
    expect(await intoMine(file())).toMatchObject({ ok: true, written: 2, replaced: 1 });
    for (const [f] of bookUpdates()) expect(f).toMatchObject({ _id: DEST, owner: USER });
    for (const o of ops()) expect(o.updateOne.filter.book).toBe(DEST);
    for (const [f] of db.callsOf("BookEntry", "updateMany")) expect(f).toMatchObject({ book: DEST });
    for (const op of ["create", "deleteOne", "deleteMany", "insertMany", "updateOne"]) expect(db.callsOf("BookEntry", op)).toEqual([]);
  });

  it("primero se hace privado y se marca como incompleto, y al final se completa", async () => {
    const order: string[] = [];
    db.results["Book.updateOne"] = (_f: unknown, u: { $set: { visibility?: string; imports: { complete: boolean }[] } }) => {
      order.push(`libro ${u.$set.visibility ?? ""} ${u.$set.imports[0].complete}`);
      return { matchedCount: 1 };
    };
    db.results["BookEntry.bulkWrite"] = () => { order.push("entradas"); };
    await intoMine(file());
    expect(order).toEqual(["libro private false", "entradas", "libro  true"]);
  });

  it("si se corta, el libro queda privado e incompleto y se quita el aviso de que está en marcha", async () => {
    db.results["BookEntry.bulkWrite"] = () => { throw new Error("caída"); };
    expect(await intoMine(file())).toMatchObject({ ok: false, status: 500, error: expect.stringContaining("a medias") });
    expect(bookUpdates()).toHaveLength(2);
    expect(bookUpdates()[0][1].$set).toMatchObject({ visibility: "private", imports: [{ complete: false }] });
    expect(bookUpdates()[1][1]).toEqual({ $unset: { importing: "" } });
    expect(revalidated).toEqual([`book:${DEST}`]);
  });

  it("repetir una importación nueva que se cortó sigue en el mismo libro", async () => {
    db.results["Book.findOne"] = dest({ imports: [{ source: "CASA", complete: false, skipped: [] }] });
    expect(await save(file())).toMatchObject({ ok: true, id: DEST });
    expect(db.callsOf("Book", "create")).toEqual([]);
    expect(db.callsOf("Book", "findOne")[0][0]).toMatchObject({ owner: USER, name: "Libro de la Casa", imports: { $elemMatch: { source: "CASA", complete: false } } });
  });

  it("con otra importación en marcha en el libro, no empieza", async () => {
    db.results["Book.updateOne"] = { matchedCount: 0 };
    expect(await intoMine(file())).toEqual({ ok: false, status: 409, error: "Ya hay una importación en marcha en este libro." });
    expect(ops()).toEqual([]);
    const [filter] = bookUpdates()[0] as unknown as [{ $or: [object, { importing: { $lt: Date } }] }];
    expect(Date.now() - filter.$or[1].importing.$lt.getTime()).toBeGreaterThanOrEqual(120_000);
  });

  it("no pasa del máximo de entradas, y lo dice antes de escribir", async () => {
    mine = Array.from({ length: 2999 }, (_, i) => ({ key: `feat:${i}|1` }));
    expect(await intoMine(file())).toMatchObject({ ok: false, status: 400, error: expect.stringContaining("3000") });
    expect(writes()).toEqual([]);
  });

  it("lo que se pide sin estar en el archivo se ignora; si no queda nada, lo dice", async () => {
    expect(await save(file(), { selected: JSON.stringify(["spell:uno|casa", "spell:otro|casa", 3]) })).toMatchObject({ ok: true, written: 1 });
    expect(bookUpdates().at(-1)![1].$set).toMatchObject({ imports: [{ skipped: ["spell:dos|casa"] }] });
    db.results["Book.create"] = () => { throw new Error("no debería"); };
    for (const selected of ["[]", "roto", JSON.stringify(["spell:otro|casa"])])
      expect(await save(file(), { selected })).toMatchObject({ ok: false, status: 400, error: "Marca al menos una cosa para importar." });
  });

  it("lo que ya no viene se conserva, sustituido y con sus datos", async () => {
    mine = [{ key: "spell:viejo|casa", origin: { source: "CASA", hash: "x" } }];
    await intoMine(file());
    expect(db.callsOf("BookEntry", "updateMany")).toEqual([[{ book: DEST, key: { $in: ["spell:viejo|casa"] } }, { $set: { superseded: true, "origin.replaced": true } }]]);
  });

  it("conserva el origen de lo importado antes de otras fuentes y cambia el de esta", async () => {
    db.results["Book.findOne"] = dest({ imports: [{ source: "OTRA", complete: true }, { source: "casa", complete: true }] });
    await intoMine(file());
    expect((bookUpdates().at(-1)![1].$set.imports as { source: string }[]).map((i) => i.source)).toEqual(["OTRA", "CASA"]);
  });
});

describe("importCollection", () => {
  it("dice cuáles ya tiene el usuario y cuáles vienen por defecto", async () => {
    db.results["Book.find"] = (f: { owner: unknown }) => (f.owner === null ? [{ key: "XPHB" }, { key: "" }, { key: "XMM" }]
      : [{ _id: DEST, imports: [{ source: "CASA", path: "homebrew:spell/Ana; Casa.json" }, { source: "OTRA" }] }]);
    expect(await importCollection(USER)).toEqual({
      items: [{ path: "official:XPHB" }, { path: "homebrew:spell/Ana; Casa.json" }], communityDown: false,
      mine: ["homebrew:spell/Ana; Casa.json"], here: ["official:XPHB"],
    });
    expect(db.callsOf("Book", "find").map(([f]) => f)).toContainEqual({ owner: USER, systemId: "dnd-2024", archived: { $ne: true } });
  });
});

describe("desde la colección", () => {
  const PATH = "homebrew:spell/Ana; Casa.json";
  const from = (fields: Record<string, string>) => {
    const fd = new FormData();
    for (const [k, v] of Object.entries({ path: PATH, edition: "2024", selected: JSON.stringify(["spell:uno|casa"]), ...fields })) fd.set(k, v);
    return fd;
  };
  beforeEach(() => {
    db.results["Book.countDocuments"] = 0;
    db.results["Book.create"] = { _id: DEST };
    db.results["Book.updateOne"] = { matchedCount: 1 };
    db.results["Book.findOne"] = null;
  });

  it("se analiza igual y dice qué versión se ha revisado", async () => {
    expect(await analyzeImport(USER, from({}))).toMatchObject({ ok: true, preview: { fileName: "Ana; Casa.json", hash: "h1", units: [{ name: "Dos" }, { name: "Uno" }] } });
    expect(await analyzeImport(USER, from({ path: "homebrew:otro.json" }))).toMatchObject({ ok: false, status: 404 });
  });

  it("al guardar apunta de dónde salió y su fecha", async () => {
    expect(await saveImport(USER, from({ hash: "h1" }))).toMatchObject({ ok: true, written: 1 });
    expect(db.callsOf("Book", "create")[0][0]).toMatchObject({ imports: [{ path: PATH, updatedAt: 200 }] });
  });

  it("si ha cambiado desde la revisión, no escribe nada", async () => {
    for (const hash of ["h0", ""])
      expect(await saveImport(USER, from({ hash }))).toEqual({ ok: false, status: 409, error: "Este libro ha cambiado desde que lo revisaste: revísalo otra vez." });
    expect(writes()).toEqual([]);
  });

  it("lo de otro archivo de la colección sirve de base y no sale como contenido", async () => {
    collection.deps = [{ spell: [spell("Base", { source: "OTRA", level: 3 })] }];
    const r = await analyzeImport(USER, form(file({ spell: [{ name: "Copia", source: "CASA", _copy: { name: "Base", source: "OTRA" } }] })));
    expect(r).toMatchObject({ ok: true, preview: { units: [{ name: "Copia" }], problems: [] } });
  });
});

describe("importar primero la clase y luego sus conjuros", () => {
  type Op = { updateOne: { filter: Record<string, unknown>; update: { $set: Record<string, unknown> }; upsert?: boolean } };
  const all = file({
    spell: [spell("Uno")],
    class: [{ name: "Vigía", source: "CASA", hd: { number: 1, faces: 10 }, proficiency: ["str", "con"], startingProficiencies: {}, classFeatures: [], subclassTitle: "Senda", classSpells: ["Uno|CASA"] }],
  });
  const CLASS = "class:vigía|casa";

  it("la lista de la clase recibe los que llegan después", async () => {
    db.results["Book.updateOne"] = { matchedCount: 1 };
    const run = async (selected: string[]) => {
      const r = await saveImport(USER, form(all, { bookId: DEST, edition: "2024", selected: JSON.stringify(selected) }));
      return { r, ops: db.callsOf("BookEntry", "bulkWrite").flatMap(([o]) => o as Op[]) };
    };
    const first = (await run([CLASS])).ops[0].updateOne.update.$set;
    expect(first.data).toMatchObject({ extraSpells: [] });
    mine = [{ key: CLASS, origin: first.origin as Stored["origin"] }];
    const { r, ops } = await run([CLASS, "spell:uno|casa"]);
    expect(r).toMatchObject({ ok: true, written: 1 });
    const again = ops.filter((o) => o.updateOne.filter.key === CLASS).at(-1)!.updateOne;
    expect(again).toMatchObject({ filter: { book: DEST, "origin.edited": { $ne: true } }, update: { $set: { data: { extraSpells: [{ book: DEST, key: "spell:uno|casa" }] } } } });
    // Solo los enlaces: ni crea nada ni toca el nombre o el texto
    expect(again.upsert).toBeFalsy();
    expect(Object.keys(again.update.$set)).toEqual(["data"]);
  });
});
