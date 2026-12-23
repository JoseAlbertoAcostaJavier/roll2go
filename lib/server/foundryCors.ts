import "server-only";
import { NextRequest, NextResponse } from "next/server";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { readJsonObject } from "@/lib/server/requestBody";
import { failureResponse, type Result } from "@/lib/server/result";

/* Rutas que consulta el módulo de FoundryVTT desde la web de cada mesa. Admiten cualquier origen porque no usan cookies: lo
   que autoriza es la clave del enlace. Los errores también llevan las cabeceras; sin ellas, el navegador no deja al módulo
   leer el motivo. */
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function withCors<T extends Response>(res: T): T {
  for (const [name, value] of Object.entries(HEADERS)) res.headers.set(name, value);
  return res;
}

/** Respuesta a la consulta previa del navegador. */
export const preflight = (): Response => withCors(new Response(null, { status: 204 }));

const MAX_REQUESTS = 120;
const WINDOW_SECONDS = 60 * 60;

/**
 * Atiende `{ characterId, key, … }`: `load` recibe también el cuerpo entero. El límite por personaje se cuenta después de
 * aceptar la clave: si contara los intentos fallidos, cualquiera podría bloquear la importación de otro. `ownLimit`: `load`
 * escribe y cuenta él mismo ese límite antes de guardar.
 */
export async function answerWithKey<T extends object>(
  req: NextRequest,
  load: (characterId: unknown, key: unknown, body: Record<string, unknown>) => Promise<Result<T>>,
  respond: (result: T) => Response,
  { ownLimit = false } = {},
): Promise<Response> {
  try {
    const byIp = await rateLimit("foundry_ip", getClientIp(req), MAX_REQUESTS, WINDOW_SECONDS);
    if (!byIp.ok) return withCors(tooManyRequests(byIp.retryAfter));

    const body = await readJsonObject(req).catch(() => null);
    if (!body) return withCors(NextResponse.json({ error: "Petición no válida." }, { status: 400 }));

    const result = await load(body.characterId, body.key, body);
    if (!result.ok) return withCors(failureResponse(result));

    if (!ownLimit) {
      const byCharacter = await rateLimit("foundry_character", String(body.characterId), MAX_REQUESTS, WINDOW_SECONDS);
      if (!byCharacter.ok) return withCors(tooManyRequests(byCharacter.retryAfter));
    }

    const res = respond(result);
    res.headers.set("Cache-Control", "private, no-store");
    return withCors(res);
  } catch (err) {
    // Sin el mensaje: podría llevar la clave
    console.error("Error al exportar a FoundryVTT:", err instanceof Error ? err.name : "desconocido");
    return withCors(NextResponse.json({ error: "No se pudo exportar el personaje." }, { status: 500 }));
  }
}
