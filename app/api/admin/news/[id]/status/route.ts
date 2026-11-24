import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/server/admin/adminApi";
import { setNewsStatus, type StatusAction } from "@/lib/server/news/news";
import { failureResponse } from "@/lib/server/result";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { readJsonObject } from "@/lib/server/requestBody";

const ACTIONS: StatusAction[] = ["publish", "archive", "draft"];

/* Publicar (y enviar el aviso si se pidió y no ha salido; también reanuda uno interrumpido), retirar del listado
   público (archivar) o volver a borrador. Cuerpo: { action }. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const ctx = await requireAdminApi(req);
  if (ctx.error) return ctx.error;
  const { id } = await params;

  const limited = await rateLimit("news-write", ctx.session.id, 60, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: { action?: unknown };
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const action = ACTIONS.find((a) => a === body.action);
  if (!action) return NextResponse.json({ error: "Acción no válida." }, { status: 400 });

  const result = await setNewsStatus(id, action);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json(result);
}
