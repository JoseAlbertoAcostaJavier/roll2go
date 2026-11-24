import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { applyCustomOperation } from "@/lib/server/characters/sheetEdits";
import { failureResponse } from "@/lib/server/result";
import { readJsonObject } from "@/lib/server/requestBody";

type Ctx = { params: Promise<{ id: string }> };

// Elementos personalizados, categorías de notas, defensas a mano y orden de las secciones (ver `CustomOp`). Solo el dueño.
// Responde { ok: true, custom }.
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("sheet_custom", session.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: unknown;
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }

  const result = await applyCustomOperation(session.id, id, body);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true, custom: result.custom });
}
