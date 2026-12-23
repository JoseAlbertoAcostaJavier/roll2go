import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

// Vista previa de una referencia del asistente (fase 4, AC-14): la ruta de la entrada vuelve a comprobar en cada
// petición qué libros puede usar el usuario. Si pierde el acceso (libro retirado, campaña que lo restringe), 404.
const state = vi.hoisted(() => ({ session: { id: "u1" } as { id: string } | null, usable: ["b24"] as string[], allowed: true, userIds: [] as (string | null)[] }));
vi.mock("@/lib/server/campaigns/campaignApi", () => ({ sessionOf: async () => state.session }));
vi.mock("@/lib/server/catalog/books", () => ({
  booksByIds: async (ids: string[]) => ids.map((id) => ({ id, systemId: "dnd-2024" })),
}));
vi.mock("@/lib/server/catalog/catalog", async () => {
  class NotFoundError extends Error {}
  return {
    NotFoundError,
    usableBooks: async ({ userId, campaignId }: { userId: string | null; campaignId?: string }) => {
      state.userIds.push(userId);
      if (campaignId === "ajena") throw new NotFoundError();
      return state.usable;
    },
    resolveRef: async (ref: { book: string; key: string }, books: string[]) =>
      books.includes(ref.book) ? { ref, name: "Feat", nameEs: "Dote", data: null } : null,
  };
});

vi.mock("@/lib/server/rateLimit", () => ({
  getClientIp: () => "ip",
  rateLimit: async () => ({ ok: state.allowed, retryAfter: 60 }),
  tooManyRequests: () => new Response(null, { status: 429 }),
}));

vi.mock("@/lib/server/characters/characterAccess", () => ({
  loadCharacterBooks: async (userId: string, id: string) => (userId === "u1" && id === "p1" ? { systemId: "dnd-2024", books: ["casero"] } : null),
}));

const { GET } = await import("@/app/api/rules/entries/[bookId]/[key]/route");
const call = (book: string, campaign?: string, key = "feat:x|xphb") =>
  GET(new NextRequest(`http://localhost/api/rules/entries/${book}/feat:x${campaign ? `?campaign=${campaign}` : ""}`), {
    params: Promise.resolve({ bookId: book, key }),
  });

describe("GET /api/rules/entries/[bookId]/[key] (AC-14)", () => {
  it("con acceso, la entrada", async () => {
    state.session = { id: "u1" };
    state.usable = ["b24"];
    expect((await call("b24")).status).toBe(200);
  });

  it("sin acceso al libro (revocado o fuera de la edición), 404", async () => {
    state.usable = [];
    expect((await call("b24")).status).toBe(404);
  });

  it("con una campaña de la que no es miembro, 404; sin sesión, 401", async () => {
    state.usable = ["b24"];
    expect((await call("b24", "ajena")).status).toBe(404);
    state.session = null;
    expect((await call("b24")).status).toBe(401);
  });

  it("sin sesión, solo los conjuros de los libros públicos y con límite de peticiones", async () => {
    state.session = null;
    state.usable = ["b24"];
    expect((await call("b24", undefined, "spell:x|xphb")).status).toBe(200);
    expect(state.userIds.at(-1)).toBeNull();
    expect((await call("propio", undefined, "spell:x|xphb")).status).toBe(404);
    state.allowed = false;
    expect((await call("b24", undefined, "spell:x|xphb")).status).toBe(429);
    state.allowed = true;
  });

  it("con `character`, los libros de ese personaje; si no se puede leer, 404", async () => {
    state.session = { id: "u1" };
    state.usable = [];
    const of = (character: string) => GET(new NextRequest(`http://localhost/api/rules/entries/casero/x?character=${character}`), {
      params: Promise.resolve({ bookId: "casero", key: "item:x|1" }),
    });
    expect((await of("p1")).status).toBe(200);
    expect((await of("ajeno")).status).toBe(404);
  });
});
