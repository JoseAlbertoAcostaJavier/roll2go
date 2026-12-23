import { describe, expect, it, vi } from "vitest";

const catalog = vi.hoisted(() => ({
  listLineages: vi.fn(async (books: string[]) => ({ [`${books[0]}:species:elf|a`]: [{ ref: { book: "b", key: "lineage:umbrio|b" } }] })),
  listEntries: vi.fn(async ({ kind }: { kind: string }) => (kind === "species"
    ? [
      { ref: { book: "a", key: "species:elf|a" }, data: { hasLineages: true } },
      { ref: { book: "b", key: "species:genasi|b" }, data: { hasLineages: true } },
      { ref: { book: "b", key: "species:orc|b" }, data: { hasLineages: false } },
    ]
    : kind === "class"
      ? [
        { ref: { book: "a", key: "class:apothecary|a" }, data: { subclassLevel: 1 } },
        { ref: { book: "a", key: "class:fighter|a" }, data: { subclassLevel: 3 } },
      ]
      : [])),
}));

vi.mock("@/lib/server/catalog/catalog", () => ({
  NotFoundError: class extends Error {},
  listEntries: catalog.listEntries,
  listLineages: catalog.listLineages,
  listChoiceItems: vi.fn(async () => []),
  listMasteryWeapons: vi.fn(async () => []),
  usableBooks: vi.fn(async () => []),
}));

import { loadCreatorLists } from "@/lib/server/characters/queries";

describe("loadCreatorLists", () => {
  it("carga las subclases solo de las clases que la eligen en el nivel 1", async () => {
    catalog.listEntries.mockClear();
    const lists = await loadCreatorLists(["a", "b"]);
    const asked = catalog.listEntries.mock.calls.map(([o]) => o as { kind: string; parent?: string; parentBook?: string }).filter((o) => o.kind === "subclass");
    // Del mismo libro que la clase: otro puede traer la misma
    expect(asked.map((o) => [o.parentBook, o.parent])).toEqual([["a", "class:apothecary|a"]]);
    expect(Object.keys(lists.levelOneSubclasses)).toEqual(["a:class:apothecary|a"]);
  });

  it("los legados de todas las especies llegan en una sola lista", async () => {
    catalog.listLineages.mockClear();
    catalog.listEntries.mockClear();
    const lists = await loadCreatorLists(["a", "b", "c"]);
    expect(catalog.listLineages.mock.calls).toEqual([[["a", "b", "c"]]]);
    expect(Object.keys(lists.lineages)).toEqual(["a:species:elf|a"]);
    expect(catalog.listEntries.mock.calls.filter(([o]) => (o as { kind: string }).kind === "lineage")).toEqual([]);
  });
});
