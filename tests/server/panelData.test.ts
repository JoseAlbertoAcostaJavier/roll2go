import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Datos del panel del Asistente de Rol: vincular (solo lo propio y las campañas de las que es miembro), la tarjeta de la
// campaña (solo miembros; el homebrew «solo DM» no cuenta para el jugador) y los detalles de las referencias, que
// vuelven a comprobar el acceso a cada libro (como la vista previa, AC-14).
const USER = "a00000000000000000000001";
const DM = "a00000000000000000000002";
const CAMPAIGN = "c00000000000000000000001";
const PHB = "e00000000000000000000001";
const SECRET = "e00000000000000000000002";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const auth = vi.hoisted(() => ({ user: { id: "a00000000000000000000001" } as { id: string } | null }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Campaign", "Character", "HomebrewEntry"]) vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
vi.mock("@/lib/server/campaigns/campaignApi", () => ({ sessionOf: async () => auth.user }));
vi.mock("@/lib/server/rateLimit", () => ({ rateLimit: async () => ({ ok: true }), tooManyRequests: () => new Response(null, { status: 429 }), getClientIp: () => "ip" }));
vi.mock("@/lib/server/catalog/books", () => ({
  booksByIds: async (ids: string[]) => [
    { id: PHB, key: "XPHB", systemId: "dnd-2024", name: "Manual del Jugador (2024)" },
    { id: SECRET, key: "", systemId: "dnd-2024", name: "Libro privado de otro" },
  ].filter((b) => ids.includes(b.id)),
  sharedBooksOf: async (c: { sharedBooks?: string[] }) => (c.sharedBooks ?? []).map((id) => ({ id, key: "", systemId: "dnd-2024", name: "Del director" })),
}));
const catalog = vi.hoisted(() => ({ usable: ["e00000000000000000000001"] }));
vi.mock("@/lib/server/catalog/catalog", () => ({
  NotFoundError: class extends Error {},
  usableBooks: async () => catalog.usable,
  getEntries: async (refs: { book: string; key: string }[]) => refs.map((ref) => ({
    ref, name: "Bless", nameEs: "Bendición", bookName: "Manual del Jugador (2024)",
    data: { level: 1 }, description: "", descriptionEs: "Bendices a hasta tres criaturas.\n\nSegundo párrafo.",
  })),
}));

const { characterLine, campaignPanelInfo, refDetails } = await import("@/lib/server/chat/panelData");
const { GET: LINKABLE } = await import("@/app/api/chat/linkable/route");
const { GET: CAMPAIGN_INFO } = await import("@/app/api/chat/campaign-info/route");

beforeEach(() => {
  db.reset();
  auth.user = { id: USER };
  catalog.usable = [PHB];
});

describe("characterLine", () => {
  it("especie · clases · nivel, con hojas v1 y v2", () => {
    expect(characterLine({ species: { name: "Enano" }, classesSummary: [{ class: { name: "Guerrero", ref: { book: "b", key: "k" } }, level: 1 }] } as never))
      .toBe("Enano · Guerrero · Nivel 1");
    expect(characterLine({ classes: [{ name: "Mago", level: 3, ref: { book: "b", key: "k" } }, { name: "Pícaro", level: 2, ref: { book: "b", key: "k" } }] } as never))
      .toBe("Mago / Pícaro · Nivel 5");
    expect(characterLine(undefined)).toBe("");
  });
});

describe("vincular", () => {
  it("sin sesión, 401; con sesión, solo sus personajes y las campañas de las que es miembro", async () => {
    auth.user = null;
    expect((await LINKABLE(new NextRequest("http://localhost/api/chat/linkable"))).status).toBe(401);
    auth.user = { id: USER };
    db.results["Character.find"] = [{ _id: "b1", name: "Boris", systemId: "dnd-2024", portraitId: "p1", sheet: { species: { name: "Enano" } } }];
    db.results["Campaign.find"] = [{ _id: CAMPAIGN, name: "Strahd", systemId: "dnd-2024", owner: DM }];
    const res = await LINKABLE(new NextRequest("http://localhost/api/chat/linkable"));
    const data = await res.json();
    expect(data.characters).toEqual([{ id: "b1", name: "Boris", systemId: "dnd-2024", summary: "Enano", portraitUrl: "/api/images/p1" }]);
    expect(data.campaigns).toEqual([{ id: CAMPAIGN, name: "Strahd", systemId: "dnd-2024", role: "player", imageUrl: null }]);
    const [[charFilter]] = db.callsOf("Character", "find") as [Record<string, unknown>][];
    expect(String(charFilter.owner)).toBe(USER);
    const [[campFilter]] = db.callsOf("Campaign", "find") as [Record<string, unknown>][];
    expect(String(campFilter.members)).toBe(USER);
  });
});

describe("tarjeta de la campaña", () => {
  it("si no es miembro, nada (404 en la ruta)", async () => {
    db.results["Campaign.findOne"] = null;
    expect(await campaignPanelInfo(USER, CAMPAIGN)).toBeNull();
    const res = await CAMPAIGN_INFO(new NextRequest(`http://localhost/api/chat/campaign-info?campaign=${CAMPAIGN}`));
    expect(res.status).toBe(404);
  });

  it("libros permitidos por su sigla; el jugador cuenta el homebrew para jugadores y el de miembros elegidos si es uno", async () => {
    db.results["Campaign.findOne"] = { restrictBooks: true, allowedBooks: [PHB], owner: DM };
    db.results["HomebrewEntry.countDocuments"] = 2;
    const info = await campaignPanelInfo(USER, CAMPAIGN);
    expect(info).toEqual({ restricted: true, books: [{ id: PHB, label: "XPHB", name: "Manual del Jugador (2024)" }], homebrew: true, imageUrl: null });
    const [[filter]] = db.callsOf("HomebrewEntry", "countDocuments") as [Record<string, unknown>][];
    expect(JSON.parse(JSON.stringify(filter.$or))).toEqual([{ visibility: "players" }, { visibility: "selected", visibleTo: USER }]);
  });

  it("los libros del director salen aunque no haya límite", async () => {
    db.results["Campaign.findOne"] = { restrictBooks: false, owner: DM, systemId: "dnd-2024", sharedBooks: [PHB] };
    db.results["HomebrewEntry.countDocuments"] = 0;
    expect(await campaignPanelInfo(USER, CAMPAIGN)).toMatchObject({ restricted: false, books: [{ id: PHB, label: "Del director" }] });
  });

  it("el DM cuenta todo el homebrew", async () => {
    db.results["Campaign.findOne"] = { restrictBooks: false, owner: USER };
    db.results["HomebrewEntry.countDocuments"] = 0;
    expect(await campaignPanelInfo(USER, CAMPAIGN)).toMatchObject({ restricted: false, books: [], homebrew: false });
    const [[filter]] = db.callsOf("HomebrewEntry", "countDocuments") as [Record<string, unknown>][];
    expect(filter.visibility).toBeUndefined();
    expect(filter.$or).toBeUndefined();
  });
});

describe("detalles de las referencias", () => {
  it("solo de los libros que puede usar ahora; con nivel, sigla y primer párrafo", async () => {
    const details = await refDetails(USER, [
      { book: PHB, key: "spell:bless|xphb", kind: "spell" },
      { book: SECRET, key: "spell:secreto|x", kind: "spell" },
      { book: "no-es-un-id", key: "x", kind: "spell" },
    ]);
    expect(details).toEqual([{ book: PHB, key: "spell:bless|xphb", detail: "Conjuro de nivel 1 · XPHB", summary: "Bendices a hasta tres criaturas." }]);
  });

  it("sin descripción en español no hay resumen (no se enseña el texto en inglés)", async () => {
    const real = (await import("@/lib/server/catalog/catalog")).getEntries;
    vi.spyOn(await import("@/lib/server/catalog/catalog"), "getEntries").mockImplementationOnce(async (refs) =>
      (await real(refs)).map((e) => ({ ...e, description: "Rogues rely on cunning.", descriptionEs: "" })));
    const [d] = await refDetails(USER, [{ book: PHB, key: "class:rogue|xphb", kind: "class" }]);
    expect(d).toMatchObject({ detail: "Clase · XPHB", summary: "" });
  });

  it("acceso revocado: sin detalles", async () => {
    catalog.usable = [];
    expect(await refDetails(USER, [{ book: PHB, key: "spell:bless|xphb", kind: "spell" }])).toEqual([]);
  });
});
