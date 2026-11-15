import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { deleteDraft, updateDraft } from "@/lib/server/characters/drafts";
import { failureResponse } from "@/lib/server/result";
import { draftInputOf } from "../input";

type Ctx = { params: Promise<{ id: string }> };

// Sustituye el contenido de un borrador propio (mismo cuerpo que el POST). Responde { updatedAt }.
export async function PUT(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("character_draft", session.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const input = await draftInputOf(req);
  if (!input) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });

  const { id } = await params;
  const result = await updateDraft(session.id, id, input);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ updatedAt: result.updatedAt });
}

// Descarta un borrador propio
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("character_draft_delete", session.id, 120, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const { id } = await params;
  const result = await deleteDraft(session.id, id);
  if (!result.ok) return failureResponse(result);
  return new NextResponse(null, { status: 204 });
}
