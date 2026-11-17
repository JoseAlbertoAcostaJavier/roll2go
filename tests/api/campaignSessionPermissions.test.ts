import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const DM = "a00000000000000000000001";
const PLAYER = "a00000000000000000000002";
const ID = "c00000000000000000000001";
const db = await vi.hoisted(async () => (await import("../server/fakeDb")).createFakeDb());
const auth = vi.hoisted(() => ({ user: null as null | { id: string; username: string } }));
vi.mock("@/lib/server/auth/auth", () => ({ COOKIE_NAME: "session", verifySession: async () => auth.user }));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("@/lib/models/Campaign", () => ({ Campaign: db.model("Campaign") }));
vi.mock("@/lib/models/Character", () => ({ Character: db.model("Character") }));
vi.mock("@/lib/server/notifications/notify", () => ({ notify: async () => {} }));
vi.mock("@/lib/server/rateLimit", () => ({ rateLimit: async () => ({ ok: true }) }));

// Se ejercitan requireMember / requireDm reales y los servicios, no un permiso simulado en la ruta.
const session = await import("@/app/api/campaigns/[id]/session/route");
const rsvp = await import("@/app/api/campaigns/[id]/session/rsvp/route");
const notes = await import("@/app/api/campaigns/[id]/notes/route");
const milestone = await import("@/app/api/campaigns/[id]/milestone/route");
type Handler = typeof session.PUT;
const call = (handler: Handler, body: unknown = {}) => handler(new NextRequest(`http://localhost/api/campaigns/${ID}/session`, {
  method: "PUT", headers: { cookie: "session=test", "content-type": "application/json" }, body: JSON.stringify(body),
}), { params: Promise.resolve({ id: ID }) });

beforeEach(() => {
  db.reset();
  auth.user = { id: PLAYER, username: "player" };
  db.results["Campaign.findOne"] = { _id: ID, owner: DM, members: [DM, PLAYER] };
});

describe("permisos de las funciones nuevas de campaña", () => {
  it.each([session.PUT, session.DELETE, notes.PUT, milestone.POST])("un jugador no puede gestionar sesión, notas o hitos", async (handler) => {
    expect((await call(handler)).status).toBe(403);
    expect(db.callsOf("Campaign", "updateOne")).toEqual([]);
    expect(db.callsOf("Character", "find")).toEqual([]);
  });
  it("sin sesión devuelve 401; a un extraño 404", async () => {
    auth.user = null;
    expect((await call(rsvp.PUT)).status).toBe(401);
    auth.user = { id: PLAYER, username: "player" };
    db.results["Campaign.findOne"] = null;
    expect((await call(rsvp.PUT)).status).toBe(404);
    expect(db.callsOf("Campaign", "updateOne")).toEqual([]);
  });
  it("el jugador responde una sola vez mediante una escritura atómica ligada a la fecha", async () => {
    db.results["Campaign.updateOne"] = { matchedCount: 1 };
    const at = "2026-11-22T17:00:00.000Z";
    expect((await call(rsvp.PUT, { answer: "yes", at })).status).toBe(200);
    const writes = db.callsOf("Campaign", "updateOne");
    expect(writes).toHaveLength(1);
    expect(writes[0][0]).toMatchObject({ "nextSession.at": new Date(at) });
    expect(String((writes[0][0] as { members: unknown }).members)).toBe(PLAYER);
    expect(Array.isArray(writes[0][1])).toBe(true);
    expect(writes[0][2]).toMatchObject({ updatePipeline: true });
  });
  it("el DM no responde a la asistencia de su propia sesión", async () => {
    auth.user = { id: DM, username: "dm" };
    db.results["Campaign.updateOne"] = { matchedCount: 1 };
    expect((await call(rsvp.PUT, { answer: "yes", at: "2026-11-22T17:00:00Z" })).status).toBe(403);
    expect(db.callsOf("Campaign", "updateOne")).toEqual([]);
  });
  it("la escritura excluye al DM aunque la campaña cambie de dueño entre medias", async () => {
    db.results["Campaign.updateOne"] = { matchedCount: 1 };
    await call(rsvp.PUT, { answer: "maybe", at: "2026-11-22T17:00:00Z" });
    const filter = db.callsOf("Campaign", "updateOne")[0][0] as { owner: { $ne: unknown } };
    expect(String(filter.owner.$ne)).toBe(PLAYER);
  });
  it("si la convocatoria cambió, devuelve conflicto sin escribir en otra sesión", async () => {
    db.results["Campaign.updateOne"] = { matchedCount: 0 };
    expect((await call(rsvp.PUT, { answer: "yes", at: "2026-11-22T17:00:00Z" })).status).toBe(409);
    expect(db.callsOf("Campaign", "updateOne")).toHaveLength(1);
  });
  it("rechaza respuestas y fechas inválidas antes de guardar", async () => {
    expect((await call(rsvp.PUT, { answer: "otro" })).status).toBe(400);
    expect((await call(rsvp.PUT, { answer: "yes", at: "mañana" })).status).toBe(400);
    expect(db.callsOf("Campaign", "updateOne")).toEqual([]);
  });
});
