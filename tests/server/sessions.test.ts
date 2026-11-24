import { beforeEach, describe, expect, it, vi } from "vitest";
import { SignJWT } from "jose";

// Cerrar las demás sesiones al cambiar la contraseña: un token emitido antes de `sessionsValidFrom` deja de valer
const state = vi.hoisted(() => ({ banned: false, validFrom: null as number | null, missing: false }));
vi.mock("@/lib/server/auth/ban", () => ({
  sessionState: async () => ({ banned: state.banned, validFrom: state.validFrom, missing: state.missing }),
}));
process.env.AUTH_SECRET = "secreto-de-prueba-con-longitud-suficiente";

const { verifySession, rememberedSession, signSession } = await import("@/lib/server/auth/auth");
const key = new TextEncoder().encode(process.env.AUTH_SECRET);
const tokenAt = (iat: number, ttl = "1d") =>
  new SignJWT({ username: "Ana" }).setProtectedHeader({ alg: "HS256" }).setSubject("u1").setIssuedAt(iat).setExpirationTime(ttl).sign(key);

beforeEach(() => {
  state.banned = false;
  state.validFrom = null;
  state.missing = false;
});

describe("sesiones", () => {
  it("sin fecha de cierre, cualquier token válido sirve", async () => {
    expect(await verifySession(await tokenAt(Math.floor(Date.now() / 1000) - 3600))).toEqual({ id: "u1", username: "Ana" });
  });

  it("tras cambiar la contraseña, los tokens anteriores no valen y los nuevos sí", async () => {
    const now = Math.floor(Date.now() / 1000);
    state.validFrom = now * 1000;
    expect(await verifySession(await tokenAt(now - 60))).toBeNull();
    expect(await verifySession(await tokenAt(now))).toEqual({ id: "u1", username: "Ana" });
  });

  it("un baneo cierra todas las sesiones", async () => {
    state.banned = true;
    expect(await verifySession(await tokenAt(Math.floor(Date.now() / 1000)))).toBeNull();
  });

  it("el token de una cuenta borrada no vale, aunque la firma sea buena", async () => {
    state.missing = true;
    expect(await verifySession(await tokenAt(Math.floor(Date.now() / 1000)))).toBeNull();
  });

  it("al renovar el token se conserva «Recuérdame»", async () => {
    expect(rememberedSession(await signSession({ id: "u1", username: "Ana" }, true))).toBe(true);
    expect(rememberedSession(await signSession({ id: "u1", username: "Ana" }, false))).toBe(false);
    expect(rememberedSession("basura")).toBe(false);
  });
});
