import { NextRequest, NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { requireDm } from "@/lib/server/campaigns/campaignApi";
import { milestoneLevelUp } from "@/lib/server/campaigns/sessions";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

// SUBIDA POR HITOS ({ level }): avisa a los jugadores para que suban su personaje. Solo el DM.
export async function POST(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const ctx = await requireDm(req, id);
  if (ctx.error) return ctx.error;

  const limited = await rateLimit("campaign_milestone", ctx.session.id, 10, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const body = await req.json().catch(() => null);
  const result = await milestoneLevelUp(ctx, body?.level);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true, notified: result.notified });
}
