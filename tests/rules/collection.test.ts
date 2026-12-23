import { describe, expect, it } from "vitest";
import { filterCollection, joinIndexes, type CollectionItem } from "@/lib/rules/import/collection";

const ix = {
  sources: { VIG: "class/Ana; Vigías.json", VIG2: "class/Ana; Vigías.json", AV: "adventure/Ana; Aventura.json", UA24: "feat/Dotes nuevas.json" },
  props: {
    class: { "class/Ana; Vigías.json": "class" }, classFeature: { "class/Ana; Vigías.json": "class", "feat/Solo rasgos.json": "feat" },
    adventure: { "adventure/Ana; Aventura.json": "adventure" }, feat: { "feat/Dotes nuevas.json": "feat" }, spell: { "class/Ana; Vigías.json": "class" },
  },
  meta: { "Ana; Vigías.json": { n: ["Vigías"], a: ["VIG"], e: 0 }, "Dotes nuevas.json": { e: 1 } },
  timestamps: { "class/Ana; Vigías.json": { a: 100, m: 200 }, "feat/Dotes nuevas.json": { a: 50 } },
};

describe("joinIndexes", () => {
  it("une los índices, solo con lo que Roll2Go importa", () => {
    expect(joinIndexes("homebrew", ix)).toEqual([
      { path: "homebrew:class/Ana; Vigías.json", name: "Vigías", authors: "Ana", sources: ["VIG", "VIG2"], edition: "2014", kinds: ["class", "spell"], updatedAt: 200 },
      { path: "homebrew:feat/Dotes nuevas.json", name: "Dotes nuevas", authors: "", sources: ["UA24"], edition: "2024", kinds: ["feat"], updatedAt: 50 },
    ]);
  });

  it("un índice con otra forma no rompe la lista", () => {
    expect(joinIndexes("homebrew", { sources: [], props: null, meta: 3, timestamps: "x" })).toEqual([]);
    const items = joinIndexes("homebrew", { ...ix, sources: { VIG: 3 }, meta: null, timestamps: { "class/Ana; Vigías.json": 5 }, props: { ...ix.props, spell: "x" } });
    expect(items[0]).toMatchObject({ sources: [], edition: "2014", updatedAt: null, kinds: ["class"] });
  });

  it("solo valen rutas de una carpeta y un archivo JSON", () => {
    const props = { feat: { "../x.json": "x", "a/../b.json": "x", "https://x.org/a.json": "x", "feat/a.txt": "x", "feat/b\\c.json": "x", "feat/bien.json": "x" } };
    expect(joinIndexes("homebrew", { ...ix, props }).map((i) => i.path)).toEqual(["homebrew:feat/bien.json"]);
  });
});

describe("filterCollection", () => {
  const item = (path: string, over: Partial<CollectionItem>): CollectionItem => ({ path, name: path, authors: "", sources: [], edition: "2014", kinds: [], updatedAt: null, ...over });
  const items = [
    item("homebrew:class/a.json", { name: "Vigías", authors: "Ánade", sources: ["VIG"], kinds: ["class"] }),
    item("official:XPHB", { name: "Player's Handbook", sources: ["XPHB"], edition: "2024", kinds: ["class", "spell"] }),
    item("unearthed-arcana:spell/b.json", { name: "Conjuros", kinds: ["spell"], edition: "2024" }),
  ];
  const find = (f: object) => filterCollection(items, { q: "", kind: "", edition: "", repo: "", ...f }).map((i) => i.path.split(":")[0]);

  it("los oficiales primero y luego por nombre", () => {
    expect(find({})).toEqual(["official", "unearthed-arcana", "homebrew"]);
  });

  it("busca por nombre, autor o sigla, sin tildes ni mayúsculas, y combina los filtros", () => {
    expect([find({ q: "vigias" }), find({ q: "anade" }), find({ q: "xphb" })]).toEqual([["homebrew"], ["homebrew"], ["official"]]);
    expect(find({ kind: "spell", edition: "2024" })).toEqual(["official", "unearthed-arcana"]);
    expect(find({ kind: "spell", repo: "unearthed-arcana" })).toEqual(["unearthed-arcana"]);
    expect(find({ kind: "class", edition: "2014", repo: "official" })).toEqual([]);
  });
});
