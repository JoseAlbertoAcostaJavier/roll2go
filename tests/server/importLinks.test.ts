import { beforeEach, describe, expect, it, vi } from "vitest";
import { linkEntry } from "@/lib/rules/import/links";
import { BOOK_PLACEHOLDER as P } from "@/lib/rules/import/normalize";
import type { BrewEntry } from "@/lib/rules/import/brew";

const USER = "a00000000000000000000001";
const DEST = "b00000000000000000000001";
const PHB = "b00000000000000000000002";
const OTHER = "b00000000000000000000003";
const XPHB = "b00000000000000000000004";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Book", "BookEntry"]) vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
const { linkTargets } = await import("@/lib/server/books/importLinks");

type Doc = { book: string; key: string; superseded?: boolean; data?: object };
let docs: Doc[] = [];
beforeEach(() => {
  db.reset();
  docs = [];
  db.results["Book.find"] = [
    { _id: OTHER, owner: USER, key: "" }, { _id: PHB, owner: null, key: "PHB" }, { _id: XPHB, owner: null, key: "XPHB" }, { _id: DEST, owner: USER, key: "" },
  ];
  db.results["BookEntry.find"] = (f: { key: { $in: string[] } }) => docs.filter((d) => f.key.$in.includes(d.key));
});

const entry = (over: Partial<BrewEntry>): BrewEntry => ({
  kind: "feat", key: "feat:x|casa", identifier: "x", parent: null, name: "X", description: "", srd52: false, page: null, source: "CASA", data: {} as never, ...over,
});
const ref = (key: string) => ({ book: P, key });

describe("linkTargets", () => {
  it("manda el libro de destino, luego los oficiales y luego los demás propios", async () => {
    docs = [{ book: OTHER, key: "feat:a|x" }, { book: PHB, key: "feat:a|x" }, { book: DEST, key: "feat:a|x" }, { book: OTHER, key: "feat:b|x" }, { book: PHB, key: "feat:b|x" }, { book: OTHER, key: "feat:c|x" }];
    const e = entry({ data: { list: [ref("feat:a|x"), ref("feat:b|x"), ref("feat:c|x"), ref("feat:d|x")] } as never });
    const { refs } = await linkTargets(USER, DEST, [e], new Set());
    expect(Object.fromEntries([...refs].map(([k, r]) => [k, r.book]))).toEqual({ "feat:a|x": DEST, "feat:b|x": PHB, "feat:c|x": OTHER });
  });

  it("nunca busca en libros ajenos ni archivados", async () => {
    await linkTargets(USER, null, [entry({ data: { r: ref("feat:a|x") } as never })], new Set());
    expect(db.callsOf("Book", "find")[0][0]).toEqual({ systemId: "dnd-2024", archived: { $ne: true }, $or: [{ owner: null }, { owner: USER }] });
  });

  it("sin nada que enlazar no consulta", async () => {
    await linkTargets(USER, DEST, [entry({ data: { r: ref("feat:propia|casa") } as never })], new Set(["feat:propia|casa"]));
    expect(db.callsOf("BookEntry", "find")).toEqual([]);
  });

  it("un conjuro sin fuente se enlaza por nombre y, a igual nombre, al de 2024", async () => {
    docs = [{ book: PHB, key: "spell:light|phb" }, { book: XPHB, key: "spell:light|xphb" }, { book: PHB, key: "spell:jump|phb" }];
    const { refs } = await linkTargets(USER, DEST, [entry({ data: { s: [ref("spell:light"), ref("spell:jump|phb")] } as never })], new Set());
    expect(refs.get("spell:light")).toEqual({ book: XPHB, key: "spell:light|xphb" });
    expect(refs.get("spell:jump|phb")).toEqual({ book: PHB, key: "spell:jump|phb" });
  });

  const sub = entry({ kind: "subclass", key: "subclass:escudo|fighter|phb|casa", parent: { key: "class:fighter|phb" }, data: { features: [{ level: 1, ref: ref("subclassFeature:m|casa") }], spells: [], progressions: {} } as never });

  it("la subclase de una clase de 2014 que ya no se ofrece va a la de 2024", async () => {
    docs = [{ book: PHB, key: "class:fighter|phb", superseded: true }, { book: XPHB, key: "class:fighter|xphb", data: { subclassLevel: 3 } }];
    const { parents } = await linkTargets(USER, DEST, [sub], new Set());
    expect(parents.get("class:fighter|phb")).toEqual({ ref: { book: XPHB, key: "class:fighter|xphb" }, minLevel: 3 });
  });

  it("si la de 2014 está en un libro propio, se queda en ella", async () => {
    docs = [{ book: PHB, key: "class:fighter|phb", superseded: true }, { book: OTHER, key: "class:fighter|phb" }, { book: XPHB, key: "class:fighter|xphb", data: { subclassLevel: 3 } }];
    expect((await linkTargets(USER, DEST, [sub], new Set())).parents.get("class:fighter|phb")).toEqual({ ref: { book: OTHER, key: "class:fighter|phb" }, minLevel: 1 });
  });

  it("sin ninguna que se ofrezca, no hay padre; y una especie sin legados no sirve", async () => {
    docs = [{ book: PHB, key: "class:fighter|phb", superseded: true }, { book: XPHB, key: "species:dwarf|xphb", data: { hasLineages: false } }, { book: XPHB, key: "species:elf|xphb", data: { hasLineages: true } }];
    const lineage = (s: string) => entry({ kind: "lineage", key: `lineage:${s}|casa`, parent: { key: `species:${s}|phb` } });
    const { parents } = await linkTargets(USER, DEST, [sub, lineage("dwarf"), lineage("elf")], new Set());
    expect([...parents.keys()]).toEqual(["species:elf|phb"]);
  });
});

describe("linkEntry", () => {
  const targets = {
    refs: new Map([["spell:light|xphb", { book: XPHB, key: "spell:light|xphb" }]]),
    parents: new Map([["class:fighter|phb", { ref: { book: XPHB, key: "class:fighter|xphb" }, minLevel: 3 }]]),
  };
  const opts = { bookId: DEST, own: new Set(["class:v|casa", "subclassFeature:m|casa"]), ...targets };

  it("el padre de una subclase de otro libro apunta a él, y sus rasgos llegan cuando la clase da subclase", () => {
    const out = linkEntry(entry({ kind: "subclass", parent: { key: "class:fighter|phb" }, data: { features: [{ level: 1, ref: ref("subclassFeature:m|casa") }, { level: 6, ref: ref("subclassFeature:m|casa") }], spells: [{ level: 1, ref: ref("spell:light|xphb") }] } as never }), opts);
    expect(out.parent).toEqual({ book: XPHB, key: "class:fighter|xphb" });
    expect(out.data).toEqual({
      features: [{ level: 3, ref: { book: DEST, key: "subclassFeature:m|casa" } }, { level: 6, ref: { book: DEST, key: "subclassFeature:m|casa" } }],
      spells: [{ level: 3, ref: { book: XPHB, key: "spell:light|xphb" } }],
    });
  });

  it("el padre de un rasgo del archivo está en el libro de destino", () => {
    expect(linkEntry(entry({ parent: { key: "class:v|casa" } }), opts).parent).toEqual({ book: DEST, key: "class:v|casa" });
    expect(linkEntry(entry({}), opts).parent).toBeNull();
  });

  it("de la lista de conjuros de una clase solo quedan los que existen", () => {
    const out = linkEntry(entry({ kind: "class", data: { extraSpells: [ref("spell:light|phb"), ref("spell:light|xphb")] } as never }), opts);
    expect(out.data).toEqual({ extraSpells: [{ book: XPHB, key: "spell:light|xphb" }] });
  });
});
