import { beforeEach, describe, expect, it, vi } from "vitest";

const ME = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const LEFT = "a00000000000000000000003"; // ya no está en la campaña
const C1 = "c00000000000000000000001";
const C2 = "c00000000000000000000002";
const C3 = "c00000000000000000000003";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/Friendship", () => ({ Friendship: db.model("Friendship") }));

const mocks = vi.hoisted(() => ({
  listMyCampaigns: vi.fn(),
  listMyCharacters: vi.fn(),
  listDrafts: vi.fn(),
  listNotifications: vi.fn(),
  listConversations: vi.fn(),
  loadUserCards: vi.fn(),
}));
vi.mock("@/lib/server/campaigns/queries", () => ({
  listMyCampaigns: mocks.listMyCampaigns,
  campaignCardOf: (c: { _id: string; name: string; nextSession?: { at: Date } }) => ({
    id: String(c._id),
    name: c.name,
    nextSessionAt: c.nextSession?.at && c.nextSession.at.getTime() > Date.now() ? c.nextSession.at.toISOString() : null,
  }),
}));
vi.mock("@/lib/server/characters/queries", () => ({ listMyCharacters: mocks.listMyCharacters }));
vi.mock("@/lib/server/characters/drafts", async () => ({
  listDrafts: mocks.listDrafts,
  draftHref: (d: { id: string }) => `/characters/new?draft=${d.id}`,
}));
vi.mock("@/lib/server/notifications/notifications", () => ({ listNotifications: mocks.listNotifications }));
vi.mock("@/lib/server/social/messages", () => ({ listConversations: mocks.listConversations }));
vi.mock("@/lib/server/account/userCards", () => ({ loadUserCards: mocks.loadUserCards }));

const { upcomingSessions, orderCampaigns, recentWork, loadHome, SESSION_GRACE_MS } = await import("@/lib/server/home/hub");

const NOW = Date.parse("2026-11-16T12:00:00Z");
const hours = (h: number) => new Date(NOW + h * 3600_000);

const draft = (id: string, updatedAt: string, campaign: { id: string; name: string; available: boolean } | null = null) => ({
  id, systemId: "dnd-2024", systemName: "D&D 5.5", campaign, books: [], name: id, line: "", classIcon: "",
  stepsDone: 1, stepsTotal: 6, updatedAt,
});

describe("upcomingSessions", () => {
  it("solo las sesiones por venir (o empezadas hace menos del margen), de la más cercana a la más lejana", () => {
    const campaigns = [
      { _id: C1, name: "Lejana", owner: DM, members: [DM, ME], nextSession: { at: hours(72), rsvp: [] } },
      { _id: C2, name: "Pasada", owner: DM, members: [DM, ME], nextSession: { at: new Date(NOW - SESSION_GRACE_MS - 1000) } },
      { _id: C3, name: "En juego", owner: ME, members: [ME], nextSession: { at: hours(-2), rsvp: [{ user: ME, answer: "yes" as const }] } },
      { _id: "c4", name: "Sin sesión", owner: DM, members: [DM, ME] },
    ];
    const s = upcomingSessions(campaigns, ME, NOW);
    expect(s.map((x) => x.campaignName)).toEqual(["En juego", "Lejana"]);
    expect(s[0]).toMatchObject({ isDm: true, dmId: ME, mine: "yes", place: "", note: "" });
    expect(s[1]).toMatchObject({ isDm: false, dmId: DM, mine: null, memberIds: [DM, ME] });
  });

  it("ignora una fecha no válida", () => {
    expect(upcomingSessions([{ _id: C1, name: "X", owner: DM, nextSession: { at: "no es fecha" } }], ME, NOW)).toEqual([]);
  });
});

describe("orderCampaigns", () => {
  it("primero las que tienen sesión (la más cercana antes) y luego el orden de actividad que traían", () => {
    const cards = [
      { id: "a", nextSessionAt: null },
      { id: "b", nextSessionAt: "2026-11-30T18:00:00.000Z" },
      { id: "c", nextSessionAt: null },
      { id: "d", nextSessionAt: "2026-11-20T18:00:00.000Z" },
    ];
    expect(orderCampaigns(cards).map((c) => c.id)).toEqual(["d", "b", "a", "c"]);
  });
});

describe("recentWork", () => {
  const ids = (r: { characters: { id: string }[]; drafts: { id: string }[] }) => ({
    characters: r.characters.map((c) => c.id),
    drafts: r.drafts.map((d) => d.id),
  });

  it("separa personajes y borradores, cada grupo del más reciente al más antiguo", () => {
    const chars = [
      { id: "p2", updatedAt: "2026-11-10T10:00:00.000Z" },
      { id: "p1", updatedAt: "2026-11-15T10:00:00.000Z" },
    ];
    const r = recentWork(chars, [draft("d2", "2026-11-01T09:00:00.000Z"), draft("d1", "2026-11-16T09:00:00.000Z")]);
    expect(ids(r)).toEqual({ characters: ["p1", "p2"], drafts: ["d1", "d2"] });
    expect(r.drafts[0]).toMatchObject({ href: "/characters/new?draft=d1" });
  });

  it("como mucho dos borradores; los personajes ocupan el resto de plazas y nunca menos de dos", () => {
    const chars = ["p1", "p2", "p3", "p4"].map((id, i) => ({ id, updatedAt: `2026-11-0${9 - i}T10:00:00.000Z` }));
    const three = [draft("d1", "2026-11-16T09:00:00.000Z"), draft("d2", "2026-11-15T09:00:00.000Z"), draft("d3", "2026-11-14T09:00:00.000Z")];
    expect(ids(recentWork(chars, three))).toEqual({ characters: ["p1", "p2"], drafts: ["d1", "d2"] });
    expect(ids(recentWork(chars, three.slice(0, 1)))).toEqual({ characters: ["p1", "p2", "p3"], drafts: ["d1"] });
    expect(ids(recentWork(chars, []))).toEqual({ characters: ["p1", "p2", "p3", "p4"], drafts: [] });
  });

  it("no propone seguir un borrador de una campaña de la que ya no eres miembro", () => {
    const r = recentWork([], [draft("fuera", "2026-11-16T09:00:00.000Z", { id: C1, name: "Antigua", available: false })]);
    expect(r).toEqual({ characters: [], drafts: [] });
  });
});

describe("loadHome", () => {
  beforeEach(() => {
    db.reset();
    vi.clearAllMocks();
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
    db.results["Friendship.countDocuments"] = 2;
    mocks.listMyCampaigns.mockResolvedValue({
      campaigns: [
        { _id: C1, name: "Galatea", owner: DM, members: [DM, ME], nextSession: { at: hours(48), rsvp: [{ user: ME, answer: "maybe" }, { user: LEFT, answer: "yes" }] } },
        { _id: C2, name: "Sin fecha", owner: ME, members: [ME] },
        { _id: C3, name: "Pronto", owner: DM, members: [DM, ME, LEFT], nextSession: { at: hours(24), rsvp: [{ user: LEFT, answer: "yes" }] } },
      ],
      ownerCards: new Map([[DM, { id: DM, username: "dm", displayName: "La DM", avatarUrl: null }]]),
      invites: [],
      counts: { all: 3, mine: 1, others: 2 },
      inactiveCount: 0,
      characterByCampaign: new Map(),
      pendingByCampaign: new Map(),
    });
    mocks.listMyCharacters.mockResolvedValue({
      cards: [{ id: "p1", updatedAt: "2026-11-15T10:00:00.000Z" }],
      counts: { active: 1, retired: 0, dead: 0, npc: 0, all: 1 },
      dialogCampaigns: [],
      books: [],
    });
    mocks.listDrafts.mockResolvedValue([draft("d1", "2026-11-16T09:00:00.000Z")]);
    mocks.listNotifications.mockResolvedValue({ unread: 1, items: [{ id: "n1" }] });
    mocks.listConversations.mockResolvedValue({
      total: 2,
      conversations: [
        { pair: "x", username: "ana", unread: 2 },
        { pair: "y", username: "leo", unread: 0 },
      ],
    });
    // LEFT ya no aparece entre los miembros (cuenta borrada o fuera de la campaña)
    mocks.loadUserCards.mockImplementation(async (ids: string[]) =>
      new Map(ids.filter((id) => id !== LEFT).map((id) => [id, { id, username: id, displayName: id === DM ? "La DM" : "Yo", avatarUrl: null }])),
    );
  });

  it("lista todas las campañas que diriges (para elegir dónde fijar la sesión) y los personajes por aprobar en ellas", async () => {
    mocks.listMyCampaigns.mockResolvedValueOnce({
      ...(await mocks.listMyCampaigns()),
      pendingByCampaign: new Map([[C2, 2]]),
    });
    const home = await loadHome(ME);
    expect(home.directedCampaigns).toEqual([{ id: C2, name: "Sin fecha" }]);
    expect(home.pendingApprovals).toEqual([{ campaignId: C2, campaignName: "Sin fecha", count: 2 }]);
  });

  it("solo mira tus campañas activas y tus personajes activos", async () => {
    await loadHome(ME);
    expect(mocks.listMyCampaigns).toHaveBeenCalledWith(ME, expect.objectContaining({ status: "active", owner: "all" }));
    expect(mocks.listMyCharacters).toHaveBeenCalledWith(ME, expect.objectContaining({ status: "active" }));
    expect(mocks.listDrafts).toHaveBeenCalledWith(ME);
  });

  it("destaca la sesión más cercana con los nombres de esa campaña (el DM primero) y sin respuestas de quien ya no está", async () => {
    const home = await loadHome(ME);
    expect(home.featuredSession).toMatchObject({ campaignName: "Pronto", isDm: false, rsvp: [] });
    expect(home.featuredSession?.people).toEqual([{ id: DM, displayName: "La DM" }, { id: ME, displayName: "Yo" }]);
    expect(mocks.loadUserCards).toHaveBeenCalledWith([DM, ME, LEFT]);
    expect(home.otherSessions.map((s) => [s.campaignName, s.mine])).toEqual([["Galatea", "maybe"]]);
  });

  it("ordena las campañas por sesión, cuenta mensajes sin leer y solicitudes de amistad que te han enviado", async () => {
    const home = await loadHome(ME);
    expect(home.campaigns.map((c) => c.name)).toEqual(["Pronto", "Galatea", "Sin fecha"]);
    expect(home.owners[C1]).toEqual({ username: "dm", displayName: "La DM", avatarUrl: null });
    expect(home.owners[C2]).toBeUndefined(); // la diriges tú: tu tarjeta no se carga
    expect(home.messages).toEqual({ unread: 2, conversations: [expect.objectContaining({ username: "ana" })] });
    expect(home.friendRequests).toBe(2);
    expect(db.callsOf("Friendship", "countDocuments")[0][0]).toEqual({ recipient: ME, status: "pending" });
    expect(home.recent.drafts.map((d) => d.id)).toEqual(["d1"]);
    expect(home.recent.characters.map((c) => c.id)).toEqual(["p1"]);
    expect(home.totals).toEqual({ characters: 1, activeCharacters: 1, drafts: 1, campaigns: 3, dmCampaigns: 1 });
  });

  it("sin sesiones fijadas no destaca ninguna ni pide nombres", async () => {
    mocks.listMyCampaigns.mockResolvedValueOnce({
      campaigns: [], ownerCards: new Map(), invites: [], counts: { all: 0, mine: 0, others: 0 }, inactiveCount: 0,
      characterByCampaign: new Map(), pendingByCampaign: new Map(),
    });
    const home = await loadHome(ME);
    expect(home.featuredSession).toBeNull();
    expect(mocks.loadUserCards).not.toHaveBeenCalled();
  });
});
