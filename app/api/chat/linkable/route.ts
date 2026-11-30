import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { listLinkable } from "@/lib/server/chat/panelData";

/* Personajes propios y campañas de las que es miembro, para «Vincular personaje» y «Vincular campaña» en el modo general
   del Asistente de Rol. Al preguntar, /api/chat vuelve a comprobar el acceso con el id. */
export async function GET(req: NextRequest) {
  const user = await sessionOf(req);
  if (!user) return NextResponse.json({ error: "Inicia sesión para vincular un personaje o una campaña." }, { status: 401 });
  const limited = await rateLimit("assistant_history", user.id, 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  return NextResponse.json(await listLinkable(user.id), { headers: { "Cache-Control": "private, no-store" } });
}
