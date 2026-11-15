import { beforeEach, describe, expect, it, vi } from "vitest";

const OWNER = "a00000000000000000000001";
const VIEWER = "a00000000000000000000002";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const state = vi.hoisted(() => ({ relation: "none" as string, block: { byMe: false, byThem: false, any: false } }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["User", "Friendship", "Character"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
vi.mock("@/lib/server/social/friends", () => ({ relationBetween: async () => state.relation }));
vi.mock("@/lib/server/social/blocks", () => ({ blockStatus: async () => state.block }));

const { loadProfilePage } = await import("@/lib/server/account/userProfile");

const user = (privacy: Record<string, string>) => ({
  _id: OWNER, username: "Ana", displayName: "", pronouns: "Ella", location: "Barcelona", bio: "", lookingForGroup: true,
  favoriteSystems: ["dnd-2024", "no-existe"], playingSince: 2015, privacy, createdAt: new Date("2026-10-01"),
});

beforeEach(() => {
  db.reset();
  state.relation = "none";
  state.block = { byMe: false, byThem: false, any: false };
  db.results["Friendship.countDocuments"] = 2;
  db.results["Character.countDocuments"] = 1;
  db.results["Character.find"] = [{ _id: "c1", name: "Beleth", systemId: "dnd-2024", status: "active", sheet: {} }];
  db.results["Friendship.find"] = [];
  db.results["User.find"] = [];
});

describe("loadProfilePage", () => {
  it("a un desconocido no le llega lo que es solo para amigos ni lo de solo yo", async () => {
    db.results["User.findOne"] = user({ characters: "friends", friends: "nobody", location: "friends" });
    const p = await loadProfilePage(VIEWER, "ana");
    expect(p).toMatchObject({ viewer: "other", location: null, characterCount: null, characters: null, friendCount: null, friends: null, privacy: null });
    expect(db.callsOf("Character", "find")).toHaveLength(0);
  });

  it("un amigo ve lo de amigos, pero no lo de solo yo", async () => {
    state.relation = "friend";
    db.results["User.findOne"] = user({ characters: "friends", friends: "nobody", location: "friends" });
    const p = await loadProfilePage(VIEWER, "ana");
    expect(p).toMatchObject({ viewer: "friend", location: "Barcelona", characterCount: 1, friendCount: null, friends: null });
    expect(p?.characters?.map((c) => c.name)).toEqual(["Beleth"]);
    // Los PNJ (del DM) no salen en el perfil de otro
    expect(db.callsOf("Character", "find")[0][0]).toMatchObject({ owner: OWNER, status: { $ne: "npc" } });
  });

  it("un bloqueo quita las ventajas de ser amigos", async () => {
    state.relation = "friend";
    state.block = { byMe: false, byThem: true, any: true };
    db.results["User.findOne"] = user({ characters: "friends", friends: "friends", location: "friends" });
    expect(await loadProfilePage(VIEWER, "ana")).toMatchObject({ viewer: "other", blockedByThem: true, characters: null, location: null });
  });

  it("el dueño lo ve todo, con su privacidad, y solo los sistemas que existen", async () => {
    db.results["User.findOne"] = user({ characters: "nobody", friends: "nobody", location: "nobody" });
    const p = await loadProfilePage(OWNER, "ana");
    expect(p).toMatchObject({
      viewer: "self", location: "Barcelona", characterCount: 1, friendCount: 2, displayName: "Ana",
      favoriteSystems: [{ id: "dnd-2024", name: "D&D 5.5 (2024)" }], playingSince: 2015, lookingForGroup: true,
      privacy: { characters: "nobody", friends: "nobody", location: "nobody" },
    });
  });

  it("sin usuario verificado con ese nombre, null", async () => {
    db.results["User.findOne"] = null;
    expect(await loadProfilePage(VIEWER, "nadie")).toBeNull();
  });
});
