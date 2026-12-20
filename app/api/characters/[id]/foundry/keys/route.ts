import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { clearExportKey, createExportKey, getExportKey } from "@/lib/server/characters/foundryExport";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

const PRIVATE = { headers: { "Cache-Control": "private, no-store" } };
const noSession = () => NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

// La clave del enlace para FoundryVTT: { key }, o null si no hay enlace. Solo el dueño
export async function GET(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return noSession();
  const result = await getExportKey(session.id, (await params).id);
  return result.ok ? NextResponse.json({ key: result.key }, PRIVATE) : failureResponse(result);
}

// Crea el enlace o lo cambia por otro (el anterior deja de valer)
export async function POST(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return noSession();
  const limited = await rateLimit("foundry_key", session.id, 20, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const result = await createExportKey(session.id, (await params).id);
  return result.ok ? NextResponse.json({ key: result.key }, PRIVATE) : failureResponse(result);
}

// Anula el enlace
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return noSession();
  const result = await clearExportKey(session.id, (await params).id);
  return result.ok ? NextResponse.json({ ok: true }) : failureResponse(result);
}
