import "server-only";
import { SignJWT, decodeJwt, jwtVerify } from "jose";
import { sessionState } from "@/lib/server/auth/ban";

export const COOKIE_NAME = "roll2go_session";

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s) throw new Error("Falta AUTH_SECRET en .env.local");
  return new TextEncoder().encode(s);
}

// Crea el token firmado. Con "Recuérdame" dura 30 días; sin él, 1 día
export async function signSession(user: { id: string; username: string }, remember: boolean) {
  return new SignJWT({ username: user.username })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(remember ? "30d" : "1d")
    .sign(secret());
}

// Devuelve el usuario si el token es válido, no ha caducado, la cuenta existe, no está baneada y la sesión no se ha cerrado
// (al cambiar la contraseña se cierran las sesiones anteriores); si no, null.
// Todas las páginas y rutas pasan por aquí, así que un baneo cierra todas las sesiones abiertas.
export async function verifySession(token: string) {
  let session;
  let issuedAt = 0;
  try {
    const { payload } = await jwtVerify(token, secret());
    session = { id: payload.sub as string, username: payload.username as string };
    issuedAt = (payload.iat ?? 0) * 1000;
  } catch {
    return null;
  }
  const state = await sessionState(session.id);
  if (state.banned || state.missing) return null;
  if (state.validFrom !== null && issuedAt < state.validFrom) return null;
  return session;
}

/** Si el token se creó con «Recuérdame» (dura más de un día). Sirve para renovarlo igual. */
export function rememberedSession(token: string) {
  try {
    const { iat, exp } = decodeJwt(token);
    return !!iat && !!exp && exp - iat > 24 * 3600;
  } catch {
    return false;
  }
}

// httpOnly: el JavaScript del navegador no puede leer la cookie.
// Sin maxAge es una cookie de sesión: se borra al cerrar el navegador.
export function sessionCookieOptions(remember: boolean) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    ...(remember ? { maxAge: 60 * 60 * 24 * 30 } : {}),
  };
}

// Evita redirecciones a otras webs: solo se aceptan rutas internas ("/algo", nunca "//otra.com")
export function safeRedirect(path?: string | null) {
  return path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\") ? path : "/";
}