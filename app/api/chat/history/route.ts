import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { CONTEXT_ERRORS, historyContextDeps, parseRequestContext, resolveAssistantContext } from "@/lib/server/chat/assistantContext";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { deleteHistory, loadHistory } from "@/lib/server/chat/history";
import type { ResolvedAssistantContext } from "@/lib/server/chat/assistantContext";
import type { AssistantRequestContext } from "@/lib/shared/assistant";

/* Historial del Asistente de Rol de un contexto (fase 6). El contexto llega en la dirección, igual que en /api/chat, y
   se vuelve a autorizar en cada petición: si el usuario ya no puede ver ese personaje o esa campaña (expulsado, personaje
   ajeno), la respuesta es la misma que en el chat (404) y no se devuelve ni se borra nada (AC-21). */

type Resolved = { userId: string; requested: AssistantRequestContext; ctx: ResolvedAssistantContext };

async function contextOf(req: NextRequest): Promise<{ error: NextResponse } | Resolved> {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifySession(token) : null;
  if (!user) return { error: NextResponse.json({ error: "Inicia sesión para guardar tus conversaciones." }, { status: 401 }) };
  // El panel la pide al abrir cada contexto: un tope holgado para un uso normal
  const limited = await rateLimit("assistant_history", user.id, 300, 3600);
  if (!limited.ok) return { error: tooManyRequests(limited.retryAfter) };

  const sp = req.nextUrl.searchParams;
  const body: Record<string, unknown> = {};
  // `draftId`: en el creador, cada borrador guardado tiene su conversación (parseRequestContext valida su forma)
  for (const k of ["mode", "systemId", "campaignId", "characterId", "stage", "step", "draftId"]) {
    const v = sp.get(k);
    if (v) body[k] = v;
  }
  if (sp.get("adaptToCampaign") === "false") body.adaptToCampaign = false;
  const requested = parseRequestContext(body);
  if (!requested) return { error: NextResponse.json({ error: CONTEXT_ERRORS.badRequest }, { status: 400 }) };
  // Solo propiedad o pertenencia: sin montar la ficha ni el contexto de la campaña
  const resolved = await resolveAssistantContext(requested, user.id, historyContextDeps);
  if (!resolved.ok) return { error: NextResponse.json({ error: resolved.error }, { status: resolved.status }) };
  return { userId: user.id, requested, ctx: resolved.context };
}

export async function GET(req: NextRequest) {
  const c = await contextOf(req);
  if ("error" in c) return c.error;
  return NextResponse.json({ messages: await loadHistory(c.userId, c.requested, c.ctx) });
}

export async function DELETE(req: NextRequest) {
  const c = await contextOf(req);
  if ("error" in c) return c.error;
  await deleteHistory(c.userId, c.requested, c.ctx);
  return NextResponse.json({ ok: true });
}
