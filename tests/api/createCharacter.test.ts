import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const CAMPAIGN = "c00000000000000000000001";
const created = vi.hoisted(() => [] as Record<string, unknown>[]);
const draftsDeleted = vi.hoisted(() => [] as unknown[][]);

vi.mock("@/lib/server/campaigns/campaignApi", () => ({ sessionOf: async () => ({ id: "a00000000000000000000003" }) }));
vi.mock("@/lib/server/rateLimit", () => ({
  rateLimit: async () => ({ ok: true }),
  tooManyRequests: () => new Response(null, { status: 429 }),
}));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.mock("@/lib/models/Campaign", () => ({
  Campaign: {
    findOne: () => ({
      select: () => ({
        lean: async () => ({
          _id: "c00000000000000000000001",
          owner: "a00000000000000000000002",
          systemId: "dnd-2024",
          restrictBooks: false,
          characters: { allowed: true, internal: true, external: true },
        }),
      }),
    }),
  },
}));
vi.mock("@/lib/models/CampaignImage", () => ({ CampaignImage: { deleteMany: async () => {} } }));
vi.mock("@/lib/models/Character", () => ({
  Character: { create: async (doc: Record<string, unknown>) => (created.push(doc), { _id: "b00000000000000000000001" }) },
}));
vi.mock("@/lib/server/notifications/notify", () => ({ notify: async () => {} }));
const moved = vi.hoisted(() => [] as unknown[][]);
vi.mock("@/lib/server/chat/history", () => ({
  moveDraftConversationToCharacter: async (...args: unknown[]) => void moved.push(args),
}));
vi.mock("@/lib/server/characters/drafts", () => ({
  deleteDraft: async (...args: unknown[]) => (draftsDeleted.push(args), { ok: true }),
}));
vi.mock("@/lib/server/catalog/catalog", () => ({
  NotFoundError: class extends Error {},
  listEntries: async () => [],
  resolveRef: async () => null,
  usableBooks: async () => ["libro"],
}));
vi.mock("@/lib/rules/dnd2024/creation/validateSheet", () => ({
  validateSheet: async () => ({ ok: true, sheet: { version: 2, alignment: "" } }),
}));

const { POST } = await import("@/app/api/characters/route");

describe("POST /api/characters", () => {
  it("creado desde la campaña: queda aprobado en ella", async () => {
    const form = new FormData();
    form.set("system", "dnd-2024");
    form.set("name", "Prueba");
    form.set("status", "active");
    form.set("pronouns", "");
    form.set("campaign", CAMPAIGN);
    form.set("sheet", "{}");
    form.set("draft", "e00000000000000000000001");
    const res = await POST(new NextRequest("http://localhost/api/characters", { method: "POST", body: form }));
    expect(res.status).toBe(201);
    expect(created[0]).toMatchObject({ campaign: CAMPAIGN, origin: "internal", campaignStatus: "approved" });
    // El borrador del que salía se borra al crearlo
    expect(draftsDeleted).toEqual([["a00000000000000000000003", "e00000000000000000000001"]]);
    // …y su conversación con el asistente pasa a ser la del personaje
    expect(moved).toEqual([["a00000000000000000000003", "e00000000000000000000001", "b00000000000000000000001"]]);
  });
});
