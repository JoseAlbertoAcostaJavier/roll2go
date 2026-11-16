import { NextRequest, NextResponse } from "next/server";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { requireDm } from "@/lib/server/campaigns/campaignApi";
import { saveDmNotes } from "@/lib/server/campaigns/sessions";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

// GUARDAR las notas privadas del DM ({ notes }). Solo el DM.
export async function PUT(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const ctx = await requireDm(req, id);
  if (ctx.error) return ctx.error;

  const limited = await rateLimit("campaign_notes", ctx.session.id, 120, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const body = await req.json().catch(() => null);
  const result = await saveDmNotes(ctx, body?.notes);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true });
}
