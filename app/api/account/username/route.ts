import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { usernameAvailability } from "@/lib/server/account/settings";

// ¿Está libre este nombre de usuario? Se consulta mientras se escribe en Ajustes → Cuenta
export async function GET(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("username_check", session.id, 60, 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const u = (req.nextUrl.searchParams.get("u") ?? "").slice(0, 40);
  return NextResponse.json(await usernameAvailability(session.id, u));
}
