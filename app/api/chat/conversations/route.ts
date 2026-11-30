import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { deleteAllHistory, deleteConversationByKey, listConversations } from "@/lib/server/chat/history";
import { readJsonObject } from "@/lib/server/requestBody";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";

/* Conversaciones guardadas del Asistente de Rol para el historial del panel. Se vuelven a autorizar al listar: las de
   un personaje o una campaña a los que ya no tiene acceso no salen (ni su nombre). */
export async function GET(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifySession(token) : null;
  if (!user) return NextResponse.json({ error: "Inicia sesión para ver tus conversaciones." }, { status: 401 });
  const limited = await rateLimit("assistant_history", user.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  return NextResponse.json({ conversations: await listConversations(user.id) }, { headers: { "Cache-Control": "private, no-store" } });
}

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
