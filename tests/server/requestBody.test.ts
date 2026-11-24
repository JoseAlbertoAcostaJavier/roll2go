import { describe, expect, it } from "vitest";

// JSON válido con otra forma (null, listas, números) se rechaza igual que el JSON roto: la ruta responde 400, no 500
const { readJsonObject } = await import("@/lib/server/requestBody");
const req = (body: string) => new Request("http://x/api", { method: "POST", body });

describe("cuerpo de la petición", () => {
  it("acepta un objeto", async () => {
    expect(await readJsonObject(req('{"a":1}'))).toEqual({ a: 1 });
  });

  it.each(["null", "[]", "[{}]", "3", '"texto"', "true", "{roto"])("rechaza %s", async (body) => {
    await expect(readJsonObject(req(body))).rejects.toThrow();
  });
});
