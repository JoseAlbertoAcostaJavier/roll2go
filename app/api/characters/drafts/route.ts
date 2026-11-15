import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { createDraft } from "@/lib/server/characters/drafts";
import { failureResponse } from "@/lib/server/result";
import { draftInputOf } from "./input";

// Guarda un borrador nuevo del creador: JSON { system, campaign, books, data, name, line, classIcon, stepsDone,
// stepsTotal }. Responde 201 { id, updatedAt }.
export async function POST(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("character_draft", session.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const input = await draftInputOf(req);
  if (!input) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });

  const result = await createDraft(session.id, input);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ id: result.id, updatedAt: result.updatedAt }, { status: 201 });
}
