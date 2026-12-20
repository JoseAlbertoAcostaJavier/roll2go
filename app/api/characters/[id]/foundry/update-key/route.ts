import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { clearUpdateKey, createUpdateKey, hasUpdateKey } from "@/lib/server/characters/foundryUpdateKey";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

const PRIVATE = { headers: { "Cache-Control": "private, no-store" } };
const noSession = () => NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

// Si el personaje se puede actualizar desde FoundryVTT: { enabled }. La clave no se puede volver a ver. Solo el dueño
export async function GET(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return noSession();
  const result = await hasUpdateKey(session.id, (await params).id);
  return result.ok ? NextResponse.json({ enabled: result.enabled }, PRIVATE) : failureResponse(result);
}

// Crea la clave (la anterior deja de valer) y la devuelve esta única vez
export async function POST(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return noSession();
  const limited = await rateLimit("foundry_update_key", session.id, 20, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const result = await createUpdateKey(session.id, (await params).id);
  return result.ok ? NextResponse.json({ key: result.key }, PRIVATE) : failureResponse(result);
}

// Anula la clave: desde FoundryVTT ya no se puede actualizar
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return noSession();
  const result = await clearUpdateKey(session.id, (await params).id);
  return result.ok ? NextResponse.json({ ok: true }) : failureResponse(result);
}
