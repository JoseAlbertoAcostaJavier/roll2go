import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { requestOrigin } from "@/lib/server/origin";

const req = (headers: Record<string, string>) => new NextRequest("http://localhost:3000/api/x", { headers });

describe("requestOrigin", () => {
  it("la dirección con la que ha entrado quien pide, no la interna del servidor", () => {
    expect(requestOrigin(req({ host: "10.147.17.5:3000" }))).toBe("http://10.147.17.5:3000");
  });
  it("detrás de un proxy, la pública", () => {
    expect(requestOrigin(req({ host: "interno:3000", "x-forwarded-host": "roll2go.es", "x-forwarded-proto": "https" }))).toBe("https://roll2go.es");
  });
  it("sin cabecera o con una que no es un host, la del servidor", () => {
    expect(requestOrigin(req({}))).toBe("http://localhost:3000");
    expect(requestOrigin(req({ host: "a/b?c" }))).toBe("http://localhost:3000");
    expect(requestOrigin(req({ host: "a.es", "x-forwarded-proto": "javascript" }))).toBe("http://a.es");
  });
});
