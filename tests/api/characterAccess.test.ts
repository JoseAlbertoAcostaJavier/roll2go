import { beforeEach, describe, expect, it, vi } from "vitest";

// Base de datos falsa: un personaje y una campaña con su DM y sus miembros. `Campaign.exists` evalúa el filtro.
const OWNER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const MEMBER = "a00000000000000000000003";
const CAMPAIGN = "c00000000000000000000001";
const ID = "b00000000000000000000001";
const db = vi.hoisted(() => ({ character: null as Record<string, unknown> | null, own: [] as string[], asked: [] as string[][], loadedWith: [] as string[] }));
const sheet = { version: 2 };

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("@/lib/models/Character", () => ({
  Character: { findById: () => ({ lean: async () => db.character }) },
}));
vi.mock("@/lib/models/Campaign", () => ({
  Campaign: {
    exists: async (f: { _id: string; owner?: string; members?: string }) => {
      if (f._id !== CAMPAIGN) return null;
      if (f.owner !== undefined) return f.owner === DM ? { _id: CAMPAIGN } : null;
      return f.members !== undefined && [DM, OWNER, MEMBER].includes(f.members) ? { _id: CAMPAIGN } : null;
    },
  },
}));
vi.mock("@/lib/server/catalog/catalog", () => ({
  NotFoundError: class extends Error {},
  getEntries: async () => [],
  getEntry: async () => null,
  usableBooks: async () => ["libro"],
}));
vi.mock("@/lib/server/catalog/books", () => ({
  ownBookIds: async (ids: string[]) => {
    db.asked.push(ids);
    return ids.filter((id) => db.own.includes(id));
  },
}));
vi.mock("@/lib/rules/dnd2024/sheet/sheetEntries", () => ({
  loadSheetEntries: async (_sheet: unknown, books: string[]) => {
    db.loadedWith = books;
    return new Map();
  },
}));
vi.mock("@/lib/rules/dnd2024/sheet/upgrade", () => ({
  loadUpgradeEntries: async () => new Map(),
  missingForUpgrade: () => [],
  upgradeSheet: (s: unknown) => s,
}));

const { loadCharacterBooks, loadCharacterFor } = await import("@/lib/server/characters/characterAccess");

const readable = async (userId: string) => (await loadCharacterFor(userId, ID, "read")) !== null;

describe("loadCharacterFor: personajes pendientes y aprobados", () => {
  const base = { _id: ID, owner: OWNER, systemId: "dnd-2024", campaign: CAMPAIGN, books: [], sheet };

  beforeEach(() => {
    db.character = null;
  });

  it("pendiente: lo leen el dueño y el DM, no otro miembro", async () => {
    db.character = { ...base, campaignStatus: "pending" };
    expect(await readable(OWNER)).toBe(true);
    expect(await readable(DM)).toBe(true);
    expect(await readable(MEMBER)).toBe(false);
  });

  it("aprobado: lo lee cualquier miembro", async () => {
    db.character = { ...base, campaignStatus: "approved" };
    expect(await readable(MEMBER)).toBe(true);
    expect(await readable(DM)).toBe(true);
  });

  it("sin estado (personajes antiguos): cuenta como aprobado", async () => {
    db.character = { ...base };
    expect(await readable(MEMBER)).toBe(true);
  });

  it("nadie más que el dueño escribe, aunque esté aprobado", async () => {
    db.character = { ...base, campaignStatus: "approved" };
    expect(await loadCharacterFor(DM, ID, "write")).toBeNull();
  });
});

describe("libros propios que la ficha ya usa", () => {
  const using = (...books: string[]) => ({
    _id: ID, owner: OWNER, systemId: "dnd-2024", campaign: CAMPAIGN, books: [],
    sheet: { version: 2, inventory: { items: books.map((book) => ({ ref: { book, key: "item:x" } })) } },
  });
  beforeEach(() => {
    db.own = ["casero"];
    db.asked = [];
  });

  it("los conserva aunque ya no se compartan o estén archivados; un oficial no permitido sigue fuera", async () => {
    db.character = using("libro", "casero", "oficial-no-permitido");
    const found = await loadCharacterFor(OWNER, ID, "read");
    expect(found?.books).toEqual(["libro", "casero"]);
    expect(db.loadedWith).toEqual(["libro", "casero"]);
    expect(db.asked).toEqual([["casero", "oficial-no-permitido"]]);
  });

  it("si no falta ninguno, no se hace otra consulta", async () => {
    db.character = using("libro");
    expect((await loadCharacterFor(OWNER, ID, "read"))?.books).toEqual(["libro"]);
    expect(db.asked).toEqual([]);
  });

  it("los libros para elegir contenido, solo al dueño: incluyen sus libros privados aunque no los comparta", async () => {
    db.character = using("casero");
    expect(await loadCharacterBooks(OWNER, ID)).toEqual({ systemId: "dnd-2024", books: ["libro", "casero"] });
    expect(await loadCharacterBooks(MEMBER, ID)).toBeNull();
    expect(await loadCharacterBooks(DM, ID)).toBeNull();
    expect(await loadCharacterBooks(OWNER, "no-es-un-id")).toBeNull();
  });
});
