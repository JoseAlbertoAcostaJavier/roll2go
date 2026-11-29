import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { applyAction } from "@/lib/server/chat/actions";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { readJsonObject } from "@/lib/server/requestBody";
import { failureResponse } from "@/lib/server/result";
import { parseAction } from "@/lib/shared/assistantActions";

/* Aplica una acción del Asistente de Rol que el usuario ha confirmado en el panel (fase 6). Solo el dueño del
   personaje; si los datos han cambiado desde la propuesta, 409 y no se toca nada (AC-26). */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifySession(token) : null;
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("assistant_actions", user.id, 60, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: { action?: unknown };
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const action = parseAction(body.action);
  if (!action) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });

  const result = await applyAction(user.id, action);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true });
}
