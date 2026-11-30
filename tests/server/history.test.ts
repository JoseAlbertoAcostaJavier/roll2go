import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Historial persistente del Asistente de Rol (fase 6): clave calculada en el servidor, guardado con tope y caducidad,
// y lectura que vuelve a autorizar el contexto (AC-21).
const USER = "a00000000000000000000001";
const CHAR = "b00000000000000000000001";
const CAMPAIGN = "c00000000000000000000001";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
const auth = vi.hoisted(() => ({ user: { id: "a00000000000000000000001" } as { id: string } | null, member: true }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
for (const name of ["Campaign", "Character"]) vi.doMock(`@/lib/models/${name}`, () => ({ [name]: db.model(name) }));
vi.doMock("@/lib/models/AssistantConversation", () => ({
  AssistantConversation: db.model("AssistantConversation"),
  ASSISTANT_MAX_MESSAGES: 40,
  ASSISTANT_RETENTION_DAYS: 30,
}));
vi.mock("@/lib/server/auth/auth", () => ({ COOKIE_NAME: "s", verifySession: async () => auth.user }));
vi.mock("@/lib/server/rateLimit", () => ({ rateLimit: async () => ({ ok: true }), tooManyRequests: () => new Response(null, { status: 429 }) }));
// Resolución del contexto: la campaña solo si sigue siendo miembro
vi.mock("@/lib/server/chat/assistantContext", async (orig) => {
  const real = await orig<typeof import("@/lib/server/chat/assistantContext")>();
  const deps = {
    findCharacter: async () => ({ owner: USER, systemId: "dnd-2024", name: "Aria", campaign: null }),
    loadCampaign: async () => (auth.member ? { systemId: "dnd-2024", isDm: false, context: "" } : null),
    characterSnapshot: async () => null,
    draftSnapshot: async () => null,
  };
  return { ...real, dbContextDeps: deps, historyContextDeps: deps };
});

const { historyKey, saveTurn, loadHistory, listConversations } = await import("@/lib/server/chat/history");
const { DELETE: DELETE_CONVERSATIONS } = await import("@/app/api/chat/conversations/route");
const { GET, DELETE } = await import("@/app/api/chat/history/route");
type Ctx = Parameters<typeof historyKey>[1];

const general: Ctx = { mode: "general", systemId: "dnd-2024", systemName: "D&D", locked: false, isDm: false };
const campaign: Ctx = { mode: "campaign", systemId: "dnd-2024", systemName: "D&D", locked: true, isDm: false, campaignId: CAMPAIGN };
const sheet: Ctx = { mode: "character", systemId: "dnd-2024", systemName: "D&D", locked: true, isDm: false, character: { id: CHAR, stage: "sheet", draft: false } };

beforeEach(() => {
  db.reset();
  auth.user = { id: USER };
  auth.member = true;
});

describe("historyKey: la decide el servidor", () => {
  it("una conversación por contexto, como en el panel", () => {
    expect(historyKey({ mode: "general" }, general)).toBe("general:dnd-2024");
    expect(historyKey({ mode: "campaign" }, campaign)).toBe(`campaign:${CAMPAIGN}`);
    expect(historyKey({ mode: "character", stage: "edition" }, sheet)).toBe(`character:${CHAR}`);
    expect(historyKey({ mode: "character", stage: "sheet" }, { ...sheet, character: { ...sheet.character!, campaignOff: true } })).toBe(`character:${CHAR}:teorico`);
    expect(historyKey({ mode: "character", stage: "creation", campaignId: CAMPAIGN }, { ...sheet, character: { stage: "creation", draft: true } }))
      .toBe(`creation:dnd-2024:${CAMPAIGN}`);
  });

  it("en el creador, cada borrador guardado tiene su conversación (auditoría UI/UX, ASIS-02)", () => {
    const creating: Ctx = { ...sheet, character: { stage: "creation", draft: true } };
    const a = historyKey({ mode: "character", stage: "creation", draftId: "d00000000000000000000001" }, creating);
    const b = historyKey({ mode: "character", stage: "creation", draftId: "d00000000000000000000002" }, creating);
    expect(a).toBe("creation:dnd-2024::d00000000000000000000001");
    expect(a).not.toBe(b);
    expect(historyKey({ mode: "character", stage: "creation" }, creating)).toBe("creation:dnd-2024:");
  });
});

describe("parseRequestContext: id de borrador", () => {
  it("solo en el creador y solo si tiene forma de id", async () => {
    const { parseRequestContext } = await import("@/lib/server/chat/assistantContext");
    const id = "d00000000000000000000001";
    expect(parseRequestContext({ mode: "character", stage: "creation", draftId: id })?.draftId).toBe(id);
    expect(parseRequestContext({ mode: "character", stage: "creation", draftId: "../x" })?.draftId).toBeUndefined();
    expect(parseRequestContext({ mode: "character", stage: "sheet", characterId: CHAR, draftId: id })?.draftId).toBeUndefined();
  });
});

describe("saveTurn y loadHistory", () => {
  it("guarda pregunta y respuesta al final, con tope de mensajes y caducidad a 30 días", async () => {
    const before = Date.now();
    await saveTurn(USER, { mode: "character", stage: "sheet" }, sheet, "¿Mi CA?", { text: "15", refs: [] });
    const [[filter, update, options]] = db.callsOf("AssistantConversation", "updateOne") as [Record<string, unknown>, Record<string, Record<string, unknown>>, unknown][];
    expect(String(filter.user)).toBe(USER);
    expect(filter.key).toBe(`character:${CHAR}`);
    expect(options).toEqual({ upsert: true });
    const push = update.$push.messages as { $each: { role: string; text: string }[]; $slice: number };
    expect(push.$each.map((m) => [m.role, m.text])).toEqual([["user", "¿Mi CA?"], ["model", "15"]]);
    expect(push.$slice).toBe(-40);
    const days = ((update.$set.expiresAt as Date).getTime() - before) / 86_400_000;
    expect(days).toBeGreaterThan(29.9);
    expect(days).toBeLessThan(30.1);
    expect(String((update.$setOnInsert as Record<string, unknown>).character)).toBe(CHAR);
  });

  it("solo lee la conversación de ese usuario y contexto, sin las caducadas", async () => {
    db.results["AssistantConversation.findOne"] = { messages: [{ role: "user", text: "hola", at: new Date() }, { role: "model", text: "¡Hola!", refs: [] }] };
    expect(await loadHistory(USER, { mode: "general" }, general)).toEqual([{ role: "user", text: "hola" }, { role: "model", text: "¡Hola!" }]);
    const [[filter]] = db.callsOf("AssistantConversation", "findOne") as [Record<string, unknown>][];
    expect(filter.key).toBe("general:dnd-2024");
    expect(filter).toHaveProperty("expiresAt.$gt");
  });
});

describe("GET y DELETE /api/chat/history", () => {
  const req = (qs: string, method = "GET") => new NextRequest(`http://localhost/api/chat/history?${qs}`, { method, headers: { cookie: "s=x" } });

  it("devuelve el historial del contexto autorizado", async () => {
    db.results["AssistantConversation.findOne"] = { messages: [{ role: "user", text: "¿Reglas de la casa?" }] };
    const res = await GET(req(`mode=campaign&campaignId=${CAMPAIGN}`));
    expect(res.status).toBe(200);
    expect((await res.json()).messages).toHaveLength(1);
  });

  it("en el creador, pide la conversación del borrador de la dirección", async () => {
    const DRAFT = "d00000000000000000000001";
    db.results["AssistantConversation.findOne"] = { messages: [] };
    const res = await GET(req(`mode=character&stage=creation&systemId=dnd-2024&draftId=${DRAFT}`));
    expect(res.status).toBe(200);
    const [[filter]] = db.callsOf("AssistantConversation", "findOne") as [Record<string, unknown>][];
    expect(filter.key).toBe(`creation:dnd-2024::${DRAFT}`);
  });

  it("AC-21: expulsado de la campaña, 404 y ni se consulta ni se borra el historial", async () => {
    auth.member = false;
    expect((await GET(req(`mode=campaign&campaignId=${CAMPAIGN}`))).status).toBe(404);
    expect((await DELETE(req(`mode=campaign&campaignId=${CAMPAIGN}`, "DELETE"))).status).toBe(404);
    expect(db.callsOf("AssistantConversation", "findOne")).toEqual([]);
    expect(db.callsOf("AssistantConversation", "deleteOne")).toEqual([]);
  });

  it("sin sesión, 401; con un contexto no válido, 400", async () => {
    auth.user = null;
    expect((await GET(req("mode=general&systemId=dnd-2024"))).status).toBe(401);
    auth.user = { id: USER };
    expect((await GET(req("mode=admin"))).status).toBe(400);
  });

  it("DELETE borra solo la conversación de ese contexto", async () => {
    expect((await DELETE(req("mode=general&systemId=dnd-2024", "DELETE"))).status).toBe(200);
    const [[filter]] = db.callsOf("AssistantConversation", "deleteOne") as [Record<string, unknown>][];
    expect([String(filter.user), filter.key]).toEqual([USER, "general:dnd-2024"]);
  });
});

describe("listConversations (Ajustes)", () => {
  const OTHER = "a00000000000000000000009";
  const LOST_CAMPAIGN = "c00000000000000000000009";
  const FOREIGN_CHAR = "b00000000000000000000009";
  const date = new Date("2026-11-20T10:00:00Z");

  it("solo las de contextos a los que sigue teniendo acceso, con su nombre", async () => {
    db.results["AssistantConversation.find"] = [
      { key: "general:dnd-2024", mode: "general", systemId: "dnd-2024", messages: [1, 2], updatedAt: date },
      { key: `campaign:${CAMPAIGN}`, mode: "campaign", systemId: "dnd-2024", campaign: CAMPAIGN, messages: [1, 2], updatedAt: date },
      { key: `campaign:${LOST_CAMPAIGN}`, mode: "campaign", systemId: "dnd-2024", campaign: LOST_CAMPAIGN, messages: [1, 2], updatedAt: date },
      { key: `character:${CHAR}:teorico`, mode: "character", systemId: "dnd-2024", character: CHAR, messages: [1, 2, 3, 4], updatedAt: date },
      { key: `character:${FOREIGN_CHAR}`, mode: "character", systemId: "dnd-2024", character: FOREIGN_CHAR, messages: [1, 2], updatedAt: date },
    ];
    db.results["Character.find"] = [
      { _id: CHAR, name: "Aria", owner: USER, sheet: { classesSummary: [{ class: { name: "Mago" }, level: 3 }] } },
      { _id: FOREIGN_CHAR, name: "Ajeno", owner: OTHER, campaign: LOST_CAMPAIGN },
    ];
    // Solo sigue siendo miembro de CAMPAIGN (la consulta filtra por miembro)
    db.results["Campaign.find"] = [{ _id: CAMPAIGN, name: "Galatea", owner: OTHER }];
    const list = await listConversations(USER);
    expect(list.map((c) => [c.kind, c.title, c.detail, c.messages])).toEqual([
      ["General", "D&D 5.5 (2024)", "Sin personaje ni campaña", 2],
      ["Campaña", "Galatea", "D&D 5.5 (2024) · Jugador", 2],
      ["Personaje", "Aria", "Mago · D&D 5.5 (2024) · opciones teóricas", 4],
    ]);
    // Grupos del historial del panel y dónde se retoma cada una (las generales, en el propio panel)
    expect(list.map((c) => [c.group, c.href])).toEqual([
      ["general", null],
      ["campaign", `/campaigns/${CAMPAIGN}`],
      ["character", `/characters/${CHAR}`],
    ]);
    const [[campaignFilter]] = db.callsOf("Campaign", "find") as [Record<string, unknown>][];
    expect(String(campaignFilter.members)).toBe(USER);
  });
});

describe("DELETE /api/chat/conversations", () => {
  const del = (body: unknown) => DELETE_CONVERSATIONS(new NextRequest("http://localhost/api/chat/conversations", {
    method: "DELETE", headers: { cookie: "s=x", "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));

  it("borra una por su clave o todas, siempre del usuario de la sesión", async () => {
    expect((await del({ key: "general:dnd-2024" })).status).toBe(200);
    const [[one]] = db.callsOf("AssistantConversation", "deleteOne") as [Record<string, unknown>][];
    expect([String(one.user), one.key]).toEqual([USER, "general:dnd-2024"]);
    expect((await del({ all: true })).status).toBe(200);
    const [[all]] = db.callsOf("AssistantConversation", "deleteMany") as [Record<string, unknown>][];
    expect(String(all.user)).toBe(USER);
  });

  it("sin sesión, 401; sin clave, 400", async () => {
    expect((await del({})).status).toBe(400);
    auth.user = null;
    expect((await del({ all: true })).status).toBe(401);
  });
});
