import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, verifySession } from "@/lib/server/auth/auth";
import { saveFeedback } from "@/lib/server/chat/feedback";
import { readJsonObject } from "@/lib/server/requestBody";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";

/* Valoración 👍/👎 de una respuesta del Asistente de Rol: `{ key, question, answer, rating: "up" | "down", reason? }`.
   Solo con sesión; una por respuesta y usuario (la última sustituye a la anterior). */
export async function POST(req: NextRequest) {
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const user = token ? await verifySession(token) : null;
  if (!user) return NextResponse.json({ error: "Inicia sesión para valorar las respuestas." }, { status: 401 });
  const limited = await rateLimit("assistant_feedback", user.id, 120, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  let body: Record<string, unknown>;
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const result = await saveFeedback(user.id, { key: body.key, question: body.question, answer: body.answer, rating: body.rating, reason: body.reason });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ok: true });
}
