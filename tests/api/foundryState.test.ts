import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const CHAR = "b00000000000000000000001";
const KEY = "A".repeat(43);
const state = vi.hoisted(() => ({ limits: [] as string[], result: null as unknown, bodies: [] as unknown[] }));

vi.mock("@/lib/server/rateLimit", async (orig) => ({
  ...(await orig<typeof import("@/lib/server/rateLimit")>()),
  getClientIp: () => "1.2.3.4",
  rateLimit: async (name: string, who: string) => {
    state.limits.push(`${name}:${who}`);
    return { ok: true, retryAfter: 60 };
  },
}));
vi.mock("@/lib/server/characters/foundryPush", () => ({
  pushByKey: async (body: unknown) => {
    state.bodies.push(body);
    return state.result;
  },
}));

const route = await import("@/app/api/v1/foundry/state/route");
const post = (body: unknown) => route.POST(new NextRequest("http://localhost:3000/api/v1/foundry/state", { method: "POST", body: JSON.stringify(body) }));
const push = { characterId: CHAR, key: KEY, base: "2026-12-21T10:00:00.000Z", changes: [{ kind: "inspiration", value: true }] };

beforeEach(() => {
  Object.assign(state, { limits: [], bodies: [], result: { ok: true, updatedAt: "2026-12-21T11:00:00.000Z", added: { f1: "l1" } } });
});

describe("POST /api/v1/foundry/state", () => {
  it("admite la consulta previa de otro origen", () => {
    expect(route.OPTIONS().headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
  it("pasa todo el cuerpo al servicio y devuelve la fecha nueva y las líneas añadidas, sin caché", async () => {
    const res = await post(push);
    expect(res.status).toBe(200);
    expect(state.bodies).toEqual([push]);
    // El del personaje lo cuenta el servicio, antes de guardar
    expect(state.limits).toEqual(["foundry_ip:1.2.3.4"]);
    expect(await res.json()).toEqual({ updatedAt: "2026-12-21T11:00:00.000Z", added: { f1: "l1" } });
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
  it("los errores también se pueden leer desde otro origen", async () => {
    for (const status of [404, 412, 400]) {
      state.result = { ok: false, status, error: "x" };
      const res = await post(push);
      expect(res.status).toBe(status);
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    }
  });
});
