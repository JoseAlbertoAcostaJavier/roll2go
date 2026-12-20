import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { exportCharacter } from "@/lib/server/characters/foundryExport";
import { requestOrigin } from "@/lib/server/origin";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { failureResponse } from "@/lib/server/result";

type Ctx = { params: Promise<{ id: string }> };

// El personaje en un archivo para importarlo en FoundryVTT, para quien puede ver su ficha
export async function GET(req: NextRequest, { params }: Ctx) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("character_foundry", session.id, 60, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const { id } = await params;
  const result = await exportCharacter(session.id, id, requestOrigin(req));
  if (!result.ok) return failureResponse(result);

  const filename = encodeURIComponent(`${result.data.character.name}.roll2go.json`);
  return NextResponse.json(result.data, {
    headers: { "Content-Disposition": `attachment; filename*=UTF-8''${filename}`, "Cache-Control": "private, no-store" },
  });
}
