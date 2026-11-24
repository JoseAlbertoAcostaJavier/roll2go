import { beforeEach, describe, expect, it, vi } from "vitest";

const OWNER = "a00000000000000000000001";
const VIEWER = "a00000000000000000000002";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const state = vi.hoisted(() => ({
  relation: "none" as string,
  block: { byMe: false, byThem: false, any: false },
  blockedIds: [] as string[],
  calls: { relation: 0, block: 0 },
}));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["User", "Friendship", "Character"]) {
  vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
}
vi.mock("@/lib/server/social/friends", () => ({
  relationBetween: async () => {
    state.calls.relation++;
    return state.relation;
  },
}));
vi.mock("@/lib/server/social/blocks", () => ({
  blockStatus: async () => {
    state.calls.block++;
    return state.block;
  },
  blockedIdsOf: async () => state.blockedIds,
}));

const { loadProfilePage } = await import("@/lib/server/account/userProfile");

const F1 = "b00000000000000000000001";
const F2 = "b00000000000000000000002";
const F3 = "b00000000000000000000003";
const P1 = "d00000000000000000000001";
const P2 = "d00000000000000000000002";

const user = (privacy: Record<string, string>, extra: Record<string, unknown> = {}) => ({
  _id: OWNER, username: "Ana", displayName: "", pronouns: "Ella", location: "Barcelona", bio: "", lookingForGroup: true,
  favoriteSystems: ["dnd-2024", "no-existe"], playingSince: 2015, privacy, createdAt: new Date("2026-10-01"),
  ...extra,
});
const withPortraits = [
  { _id: "c1", name: "Beleth", systemId: "dnd-2024", status: "active", portraitId: P1, sheet: {} },
  { _id: "c2", name: "Ilse", systemId: "dnd-2024", status: "retired", portraitId: P2, sheet: {} },
];

beforeEach(() => {
  db.reset();
  state.relation = "none";
  state.block = { byMe: false, byThem: false, any: false };
  state.blockedIds = [];
  state.calls = { relation: 0, block: 0 };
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
    db.results["Friendship.find"] = [{ requester: OWNER, recipient: F1 }, { requester: F2, recipient: OWNER }];
    db.results["User.find"] = [{ _id: F1, username: "uno" }, { _id: F2, username: "dos" }];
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

  it("el contador de amigos es el de los que se listan: sin cuentas borradas ni personas con bloqueo con el visitante", async () => {
    state.relation = "friend";
    state.blockedIds = [F2];
    db.results["User.findOne"] = user({ characters: "friends", friends: "everyone", location: "friends" });
    db.results["Friendship.find"] = [
      { requester: OWNER, recipient: F1 },
      { requester: F2, recipient: OWNER },
      { requester: OWNER, recipient: F3 },
    ];
    // F3 ya no existe; F2 tiene un bloqueo con el visitante
    db.results["User.find"] = (q: { _id: { $in: string[] } }) =>
      [{ _id: F1, username: "uno" }, { _id: F2, username: "dos" }].filter((u) => q._id.$in.includes(u._id));
    const p = await loadProfilePage(VIEWER, "ana");
    expect(p?.friends?.map((f) => f.username)).toEqual(["uno"]);
    expect(p?.friendCount).toBe(1);
  });

  it("el contador de personajes de un visitante cuenta solo los que ve (sin los PNJ)", async () => {
    state.relation = "friend";
    db.results["User.findOne"] = user({ characters: "friends", friends: "friends", location: "friends" });
    await loadProfilePage(VIEWER, "ana");
    expect(db.callsOf("Character", "countDocuments")[0][0]).toEqual({ owner: OWNER, status: { $ne: "npc" } });
    db.reset();
    db.results["User.findOne"] = user({ characters: "friends", friends: "friends", location: "friends" });
    db.results["Character.find"] = [];
    db.results["Friendship.find"] = [];
    db.results["User.find"] = [];
    await loadProfilePage(OWNER, "ana");
    expect(db.callsOf("Character", "countDocuments")[0][0]).toEqual({ owner: OWNER });
  });
});

describe("portada del perfil", () => {
  it("«Ir rotando» solo usa personajes que el visitante puede ver: con los personajes ocultos no hay portada", async () => {
    db.results["User.findOne"] = user({ characters: "friends", friends: "friends", location: "friends" }, { banner: "rotate" });
    db.results["Character.find"] = withPortraits;
    const p = await loadProfilePage(VIEWER, "ana");
    expect(p?.bannerUrl).toBeNull();
    expect(db.callsOf("Character", "find")).toHaveLength(0);
  });

  it("«Ir rotando» da la misma portada en todas las pestañas y recargas del mismo día", async () => {
    state.relation = "friend";
    db.results["User.findOne"] = user({ characters: "friends", friends: "friends", location: "friends" }, { banner: "rotate" });
    db.results["Character.find"] = withPortraits;
    const now = new Date("2026-11-17T10:00:00Z");
    const first = (await loadProfilePage(VIEWER, "ana", { now }))?.bannerUrl;
    expect([`/api/images/${P1}`, `/api/images/${P2}`]).toContain(first);
    for (let i = 0; i < 5; i++) {
      expect((await loadProfilePage(VIEWER, "ana", { now: new Date("2026-11-17T22:00:00Z") }))?.bannerUrl).toBe(first);
    }
    // El orden en que llegan no cambia la elección
    db.results["Character.find"] = [...withPortraits].reverse();
    expect((await loadProfilePage(VIEWER, "ana", { now }))?.bannerUrl).toBe(first);
  });

  it("un personaje elegido como portada se ve aunque los personajes sean privados (el formulario lo avisa)", async () => {
    db.results["User.findOne"] = user({ characters: "nobody", friends: "nobody", location: "nobody" }, { banner: "c00000000000000000000009" });
    db.results["Character.findOne"] = { portraitId: P2 };
    const p = await loadProfilePage(VIEWER, "ana");
    expect(p).toMatchObject({ characters: null, bannerUrl: `/api/images/${P2}` });
    expect(db.callsOf("Character", "findOne")[0][0]).toEqual({ _id: "c00000000000000000000009", owner: OWNER });
  });

  it("la imagen propia se ve con su encuadre; si es un GIF, se marca como animada", async () => {
    const IMG = "e00000000000000000000001";
    db.results["User.findOne"] = user(
      { characters: "nobody", friends: "nobody", location: "nobody" },
      { banner: "custom", bannerImageId: IMG, bannerAnimated: true, bannerFocus: { x: 120, y: 40, zoom: 2 } },
    );
    const p = await loadProfilePage(VIEWER, "ana");
    expect(p).toMatchObject({ bannerUrl: `/api/images/${IMG}`, bannerAnimated: true, bannerFocus: { x: 100, y: 40, zoom: 2 } });
    expect(db.callsOf("Character", "findOne")).toHaveLength(0);
  });

  it("«imagen propia» sin imagen guardada no muestra portada", async () => {
    db.results["User.findOne"] = user({ characters: "nobody", friends: "nobody", location: "nobody" }, { banner: "custom" });
    expect(await loadProfilePage(VIEWER, "ana")).toMatchObject({ bannerUrl: null, bannerAnimated: false });
  });
});

describe("ver como visitante", () => {
  it("el dueño ve su perfil como un desconocido: misma privacidad, sin consultar relaciones ni bloqueos", async () => {
    db.results["User.findOne"] = user({ characters: "friends", friends: "everyone", location: "friends" });
    const p = await loadProfilePage(OWNER, "ana", { preview: "public" });
    expect(p).toMatchObject({
      viewer: "other", relation: "none", preview: "public", location: null, characters: null, characterCount: null, privacy: null,
    });
    expect(p?.friends).toEqual([]);
    expect(state.calls).toEqual({ relation: 0, block: 0 });
  });

  it("como amigo ve lo de amigos, pero no lo de solo yo", async () => {
    db.results["User.findOne"] = user({ characters: "friends", friends: "nobody", location: "friends" });
    const p = await loadProfilePage(OWNER, "ana", { preview: "friend" });
    expect(p).toMatchObject({ viewer: "friend", preview: "friend", location: "Barcelona", characterCount: 1, friends: null });
    expect(db.callsOf("Character", "find")[0][0]).toMatchObject({ status: { $ne: "npc" } });
  });

  it("en el perfil de otro se ignora: nadie puede hacerse pasar por amigo", async () => {
    db.results["User.findOne"] = user({ characters: "friends", friends: "friends", location: "friends" });
    const p = await loadProfilePage(VIEWER, "ana", { preview: "friend" });
    expect(p).toMatchObject({ viewer: "other", preview: null, location: null, characters: null });
    expect(state.calls).toEqual({ relation: 1, block: 1 });
  });
});

