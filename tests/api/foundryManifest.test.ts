import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { version } from "@/package.json";

const state = vi.hoisted(() => ({ built: true }));
vi.mock("node:fs/promises", async (orig) => ({
  ...(await orig<typeof import("node:fs/promises")>()),
  access: async () => {
    if (!state.built) throw new Error("ENOENT");
  },
}));

const { GET } = await import("@/app/foundry/module.json/route");
const get = (headers: Record<string, string> = {}) => GET(new NextRequest("http://localhost:3000/foundry/module.json", { headers }));

beforeEach(() => {
  state.built = true;
});

describe("manifiesto del módulo de FoundryVTT", () => {
  it("lleva las direcciones de quien lo pide y la versión de Roll2Go", async () => {
    const res = await get({ host: "192.168.1.5:3000" });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(await res.json()).toMatchObject({
      id: "roll2go-importer", version, esmodules: ["main.js"],
      manifest: "http://192.168.1.5:3000/foundry/module.json", download: `http://192.168.1.5:3000/foundry/roll2go-importer.zip?v=${version}`,
    });
  });
  it("sin construir: 404 y cómo arreglarlo", async () => {
    state.built = false;
    const res = await get();
    expect(res.status).toBe(404);
    expect((await res.json()).error).toContain("npm run build:foundry");
  });
});
