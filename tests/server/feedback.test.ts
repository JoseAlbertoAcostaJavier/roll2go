import { beforeEach, describe, expect, it, vi } from "vitest";

// Valoraciones 👍/👎 del Asistente de Rol (auditoría UI/UX 30-11, ASIS-03)
const USER = "a00000000000000000000001";
const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/AssistantFeedback", () => ({ AssistantFeedback: db.model("AssistantFeedback") }));

const { saveFeedback } = await import("@/lib/server/chat/feedback");

beforeEach(() => db.reset());

describe("saveFeedback", () => {
  it("guarda una valoración por usuario y respuesta (la última la sustituye)", async () => {
    expect(await saveFeedback(USER, { key: "character:b1", question: "¿CA?", answer: "15", rating: "down", reason: "mal" })).toEqual({ ok: true });
    const [[filter, update, options]] = db.callsOf("AssistantFeedback", "updateOne") as [Record<string, unknown>, { $set: Record<string, unknown> }, unknown][];
    expect(String(filter.user)).toBe(USER);
    expect(typeof filter.hash).toBe("string");
    expect(update.$set).toMatchObject({ rating: "down", reason: "mal", key: "character:b1", question: "¿CA?", answer: "15" });
    expect(options).toEqual({ upsert: true });
  });

  it("rechaza valoraciones sin forma válida o sin usuario", async () => {
    expect(await saveFeedback(USER, { key: "k", question: "q", answer: "a", rating: "meh" })).toMatchObject({ ok: false, status: 400 });
    expect(await saveFeedback(USER, { key: "", question: "q", answer: "a", rating: "up" })).toMatchObject({ ok: false, status: 400 });
    expect(await saveFeedback("nope", { key: "k", question: "q", answer: "a", rating: "up" })).toMatchObject({ ok: false, status: 401 });
    expect(db.callsOf("AssistantFeedback", "updateOne")).toHaveLength(0);
  });
});
