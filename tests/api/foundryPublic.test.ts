import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const CHAR = "b00000000000000000000001";
const KEY = "AAAAAAAAAAAAAAAAAAAAAA";
const state = vi.hoisted(() => ({ limits: [] as string[], blocked: "", result: null as unknown, fails: false }));

vi.mock("@/lib/server/rateLimit", async (orig) => ({
  ...(await orig<typeof import("@/lib/server/rateLimit")>()),
  getClientIp: () => "1.2.3.4",
  rateLimit: async (name: string, who: string) => {
    state.limits.push(`${name}:${who}`);
    return { ok: state.blocked !== name, retryAfter: 60 };
  },
}));
const service = async () => {
  if (state.fails) throw new Error(`fallo con ${KEY}`);
  return state.result;
};
vi.mock("@/lib/server/characters/foundryExport", () => ({ exportByKey: service, portraitByKey: service }));

const character = await import("@/app/api/v1/foundry/character/route");
const portrait = await import("@/app/api/v1/foundry/portrait/route");
const post = (route: { POST: (r: NextRequest) => Promise<Response> }, body: string = JSON.stringify({ characterId: CHAR, key: KEY })) =>
  route.POST(new NextRequest("http://localhost:3000/api/v1/foundry/character", { method: "POST", body }));

beforeEach(() => {
  Object.assign(state, { limits: [], blocked: "", fails: false, result: { ok: true, data: { format: "roll2go-character" } } });
});

describe("rutas públicas de FoundryVTT", () => {
  it.each([["character", character], ["portrait", portrait]])("%s: admite la consulta previa de otro origen", async (_n, route) => {
    const res = route.OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Methods")).toBe("POST, OPTIONS");
    expect(res.headers.get("Access-Control-Allow-Headers")).toBe("Content-Type");
  });
  it("da el personaje, sin caché ni cookies", async () => {
    const res = await post(character);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ format: "roll2go-character" });
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(res.headers.get("Access-Control-Allow-Credentials")).toBeNull();
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
  });
  it("da el retrato con su tipo", async () => {
    state.result = { ok: true, body: new Uint8Array([1, 2]), contentType: "image/webp" };
    const res = await post(portrait);
    expect(res.headers.get("Content-Type")).toBe("image/webp");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([1, 2]));
  });
  it("todos los errores se pueden leer desde otro origen", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const statuses: number[] = [];
    const check = async (res: Response) => {
      statuses.push(res.status);
      expect(res.headers.get("Access-Control-Allow-Origin")).toBe("*");
    };
    await check(await post(character, "null"));
    state.result = { ok: false, status: 404, error: "Enlace no válido o anulado." };
    await check(await post(character));
    state.blocked = "foundry_ip";
    await check(await post(character));
    state.blocked = "";
    state.fails = true;
    const failed = await post(character);
    await check(failed);
    expect(await failed.json()).toEqual({ error: "No se pudo exportar el personaje." });
    expect(statuses).toEqual([400, 404, 429, 500]);
    // La clave no llega a los registros
    expect(JSON.stringify(log.mock.calls.map((c) => c.map(String)))).not.toContain(KEY);
    log.mockRestore();
  });
  it("el límite por personaje solo cuenta con la clave aceptada", async () => {
    state.result = { ok: false, status: 404, error: "Enlace no válido o anulado." };
    await post(character);
    expect(state.limits).toEqual(["foundry_ip:1.2.3.4"]);
    state.result = { ok: true, data: {} };
    await post(character);
    expect(state.limits.at(-1)).toBe(`foundry_character:${CHAR}`);
  });
});
