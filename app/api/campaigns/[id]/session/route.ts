import { NextRequest, NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { requireDm } from "@/lib/server/campaigns/campaignApi";
import { clearNextSession, setNextSession } from "@/lib/server/campaigns/sessions";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

// FIJAR o CAMBIAR la próxima sesión ({ at, place, note }). Solo el DM.
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const ctx = await requireDm(req, id);
  if (ctx.error) return ctx.error;

  const limited = await rateLimit("campaign_session", ctx.session.id, 30, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Datos no válidos." }, { status: 400 });
  const result = await setNextSession(ctx, body as Record<string, unknown>);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true });
}

// QUITAR la próxima sesión (ya se ha jugado o se cancela). Solo el DM.
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const ctx = await requireDm(req, id);
  if (ctx.error) return ctx.error;

  const result = await clearNextSession(ctx);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true });
}
