import { beforeEach, describe, expect, it, vi } from "vitest";

const DM = "a00000000000000000000001";
const PLAYER = "a00000000000000000000002";
const FRIEND = "a00000000000000000000003";
const BLOCKED = "a00000000000000000000004";
const BOOK = "b00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());

vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Book", "Campaign", "Friendship", "Block", "User"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name), pairKey: (a: string, b: string) => [a, b].sort().join(":") }));
}

const { loadBook } = await import("@/lib/server/books/bookAccess");
const { listedBookIds, visibleBooksFilter } = await import("@/lib/server/catalog/books");

beforeEach(() => db.reset());

describe("loadBook", () => {
  it("un libro privado ajeno no existe, salvo si lo comparte una campaña mía", async () => {
    db.results["Book.findById"] = { _id: BOOK, owner: DM, visibility: "private" };
    db.results["Campaign.exists"] = null;
    expect(await loadBook(BOOK, PLAYER)).toBeNull();
    db.results["Campaign.exists"] = { _id: "c1" };
    expect(await loadBook(BOOK, PLAYER)).toMatchObject({ canEdit: false });
    expect(db.callsOf("Campaign", "exists")[0][0]).toEqual({ members: PLAYER, owner: DM, sharedBooks: BOOK });
  });

  it("un visitante no pregunta por campañas; con enlace sí lo ve, sin poder editar", async () => {
    db.results["Book.findById"] = { _id: BOOK, owner: DM, visibility: "private" };
    expect(await loadBook(BOOK, null)).toBeNull();
    expect(db.callsOf("Campaign", "exists")).toEqual([]);
    db.results["Book.findById"] = { _id: BOOK, owner: DM, visibility: "link" };
    expect(await loadBook(BOOK, null)).toMatchObject({ canEdit: false });
  });

  it("su autor lo ve y lo edita, aunque esté archivado", async () => {
    db.results["Book.findById"] = { _id: BOOK, owner: DM, visibility: "private", archived: true };
    expect(await loadBook(BOOK, DM)).toMatchObject({ canEdit: true });
  });
});

describe("libros que salen en la lista", () => {
  const filterOf = () => db.callsOf("Book", "find")[0][0] as { $or: Record<string, unknown>[]; systemId: string };

  it("sin sesión: los oficiales y los públicos, sin buscar amigos", async () => {
    db.results["Book.find"] = [{ _id: BOOK }];
    expect(await listedBookIds(null, "dnd-2024")).toEqual([BOOK]);
    expect(filterOf()).toEqual({
      systemId: "dnd-2024",
      $or: [
        { owner: null, visibility: "public", listed: { $ne: false } },
        { owner: { $ne: null }, visibility: "public", archived: { $ne: true } },
      ],
    });
    expect(db.callsOf("Friendship", "find")).toEqual([]);
  });

  it("con sesión: además todos los míos y los «amigos» de mis amigos, sin los bloqueados", async () => {
    db.results["Book.find"] = [];
    db.results["Friendship.find"] = [{ requester: PLAYER, recipient: FRIEND }, { requester: BLOCKED, recipient: PLAYER }];
    db.results["Block.find"] = [{ blocker: BLOCKED, blocked: PLAYER }];
    await listedBookIds(PLAYER, "dnd-2024");
    expect(filterOf().$or.slice(2)).toEqual([
      { owner: PLAYER },
      { owner: { $in: [FRIEND] }, visibility: "friends", archived: { $ne: true } },
    ]);
  });

  it("para usar en un personaje: los oficiales y los míos sin archivar", () => {
    expect(visibleBooksFilter(PLAYER)).toEqual({
      $or: [{ owner: null, visibility: "public", listed: { $ne: false } }, { owner: PLAYER, archived: { $ne: true } }],
    });
  });
});
