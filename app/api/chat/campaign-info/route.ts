import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { campaignPanelInfo } from "@/lib/server/chat/panelData";

/* Libros permitidos, homebrew visible y portada de una campaña para la tarjeta del panel del asistente. Solo miembros:
   si no lo es (o no existe), 404 con el mismo texto. */
export async function GET(req: NextRequest) {
  const user = await sessionOf(req);
  if (!user) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });
  const limited = await rateLimit("assistant_history", user.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  const info = await campaignPanelInfo(user.id, req.nextUrl.searchParams.get("campaign") ?? "");
  if (!info) return NextResponse.json({ error: "Campaña no encontrada." }, { status: 404 });
  return NextResponse.json(info, { headers: { "Cache-Control": "private, no-store" } });
}
