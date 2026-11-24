import { describe, expect, it, vi } from "vitest";

// Si MongoDB falla, el límite sigue funcionando en memoria: el asistente (y el resto) no quedan sin protección
vi.mock("server-only", () => ({}));
vi.mock("@/lib/models/mongodb", () => ({
  connectDB: async () => {
    throw new Error("sin base de datos");
  },
}));

const { rateLimit } = await import("@/lib/server/rateLimit");

describe("límite de peticiones sin base de datos", () => {
  it("deja pasar hasta el límite y después rechaza", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const results = [];
    for (let i = 0; i < 4; i++) results.push((await rateLimit("chat", "1.2.3.4", 3, 600)).ok);
    expect(results).toEqual([true, true, true, false]);
    // Otra IP tiene su propio contador
    expect((await rateLimit("chat", "5.6.7.8", 3, 600)).ok).toBe(true);
  });
});
