import { beforeEach, describe, expect, it, vi } from "vitest";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/ImportBase", () => ({ ImportBase: db.model("ImportBase"), ImportSource: db.model("ImportSource") }));

const { loadBases, loadOfficial, loadSources } = await import("@/lib/server/books/importBases");

type Doc = { prop: string; lookup: string; source: string; data: Record<string, unknown> };
let docs: Doc[] = [];
const doc = (prop: string, name: string, source: string, over: object = {}): Doc =>
  ({ prop, lookup: `${name}|${source}`.toLowerCase(), source, data: { name, source, ...over } });
const copyOf = (name: string, source: string) => ({ _copy: { name, source } });

beforeEach(() => {
  db.reset();
  docs = [];
  db.results["ImportBase.find"] = (f: { $or?: { prop: { $in: string[] }; lookup: string }[]; source?: string }) =>
    docs.filter((d) => (f.source ? d.source === f.source : f.$or!.some((o) => o.prop.$in.includes(d.prop) && o.lookup === d.lookup)));
});
const queries = () => db.callsOf("ImportBase", "find").map(([f]) => f as { $or: { lookup: string }[] });

describe("loadBases", () => {
  it("pide solo lo que nombra el archivo y, si es otra copia, también su original", async () => {
    docs = [doc("monster", "Goblin Boss", "MM", copyOf("Goblin", "MM")), doc("monster", "Goblin", "MM"), doc("monster", "Orc", "MM")];
    const files = await loadBases({ monster: [{ name: "x", source: "CASA", ...copyOf("Goblin Boss", "MM") }] });
    expect(files.bestiary![0].monster).toHaveLength(2);
    expect(queries().map((q) => q.$or.map((o) => o.lookup))).toEqual([["goblin boss|mm"], ["goblin|mm"]]);
  });

  it("sin copias no consulta nada, y un original que no existe se pide una vez", async () => {
    await loadBases({ monster: [{ name: "x", source: "CASA" }] });
    expect(queries()).toEqual([]);
    await loadBases({ monster: [{ name: "x", source: "CASA", ...copyOf("Nada", "MM") }] });
    expect(queries()).toHaveLength(1);
  });

  it("copias que se copian entre sí terminan", async () => {
    docs = [doc("monster", "A", "MM", copyOf("B", "MM")), doc("monster", "B", "MM", copyOf("A", "MM"))];
    await loadBases({ monster: [{ name: "x", source: "CASA", ...copyOf("A", "MM") }] });
    expect(queries()).toHaveLength(2);
  });

  it("un objeto se busca en las tres listas de objetos", async () => {
    docs = [doc("baseitem", "Longsword", "PHB")];
    const files = await loadBases({ item: [{ name: "x", source: "CASA", ...copyOf("Longsword", "PHB") }] });
    expect(files.itemsBase!.baseitem).toHaveLength(1);
  });
});

describe("loadOfficial", () => {
  it("reúne todo lo de un libro y nada de otro", async () => {
    docs = [doc("feat", "Alert", "XPHB"), doc("spell", "Light", "XPHB"), doc("feat", "Otra", "TCE")];
    db.results["ImportSource.findOne"] = { source: "XPHB", name: "Player's Handbook (2024)", edition: "2024" };
    const { brew } = (await loadOfficial("xphb"))!;
    expect(brew).toMatchObject({ _meta: { sources: [{ json: "XPHB", full: "Player's Handbook (2024)" }], edition: "one" } });
    expect([brew.feat!.length, brew.spell!.length]).toEqual([1, 1]);
  });

  it("una sigla desconocida da null", async () => {
    expect(await loadOfficial("NADA")).toBeNull();
    expect(db.callsOf("ImportBase", "find")).toEqual([]);
  });

  it("la lista de libros oficiales", async () => {
    db.results["ImportSource.find"] = [{ source: "XPHB", name: "PHB", published: "2024-09-17", edition: "2024", kinds: ["feat"] }];
    expect(await loadSources()).toHaveLength(1);
  });
});
