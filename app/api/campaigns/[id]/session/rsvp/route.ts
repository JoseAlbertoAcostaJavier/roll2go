import { NextRequest, NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { requireMember } from "@/lib/server/campaigns/campaignApi";
import { answerSession } from "@/lib/server/campaigns/sessions";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

// RESPONDER a la próxima sesión ({ answer: "yes" | "maybe" | "no" }). Solo los jugadores: el DM recibe 403.
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const ctx = await requireMember(req, id);
  if (ctx.error) return ctx.error;

  const limited = await rateLimit("campaign_rsvp", ctx.session.id, 60, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const body = await req.json().catch(() => null);
  const result = await answerSession(ctx, body?.answer, body?.at);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true });
}
