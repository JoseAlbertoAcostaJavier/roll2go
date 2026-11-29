import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { deleteAllHistory, deleteConversationByKey } from "@/lib/server/chat/history";
import { readJsonObject } from "@/lib/server/requestBody";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";

/* Borrar conversaciones guardadas del Asistente de Rol desde Ajustes: una (`{ key }`) o todas (`{ all: true }`). Solo
   las del usuario de la sesión: la clave se busca junto a su id. */
export async function DELETE(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifySession(token) : null;
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const limited = await rateLimit("assistant_history", user.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  let body: { key?: unknown; all?: unknown };
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  if (body.all === true) await deleteAllHistory(user.id);
  else if (typeof body.key === "string" && body.key) await deleteConversationByKey(user.id, body.key);
  else return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
