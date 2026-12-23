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

const { analyzeImport } = await import("@/lib/server/books/bookImport");

const spell = (name: string, over: object = {}) => ({
  name, source: "CASA", page: 1, level: 1, school: "V", time: [{ number: 1, unit: "action" }], range: { type: "point", distance: { type: "self" } },
  components: { v: true }, duration: [{ type: "instant" }], entries: ["Texto."], classes: { fromClassList: [{ name: "Wizard", source: "XPHB" }] }, ...over,
});
const file = (over: object = {}) => ({
  _meta: { sources: [{ json: "CASA", full: "Libro de la Casa", authors: ["Ana"], url: "https://ejemplo.org/casa" }], edition: "one" },
  spell: [spell("Uno"), spell("Dos")], ...over,
});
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

  it("una subclase sin su clase sale bloqueada, con el motivo", async () => {
    const p = await analyze({ subclass: [{ name: "Escudo", shortName: "Escudo", source: "CASA", className: "Vigía", classSource: "CASA", subclassFeatures: [] }] });
    expect(p.units[0]).toMatchObject({ state: "blocked", checked: false, reason: expect.stringContaining("clase") });
  });
});
