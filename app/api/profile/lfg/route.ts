import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { setLookingForGroup } from "@/lib/server/account/profile";
import { readJsonObject } from "@/lib/server/requestBody";

// Activar o desactivar «Buscando grupo» sin pasar por el formulario del perfil (desde Social)
export async function PATCH(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session) return NextResponse.json({ error: "Inicia sesión." }, { status: 401 });

  const limited = await rateLimit("profile_lfg", session.id, 30, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let body: unknown;
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const value = (body as { lookingForGroup?: unknown } | null)?.lookingForGroup;
  if (typeof value !== "boolean") return NextResponse.json({ error: "Petición no válida." }, { status: 400 });

  await setLookingForGroup(session.id, value);
  return NextResponse.json({ lookingForGroup: value });
}
