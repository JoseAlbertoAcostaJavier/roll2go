import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { getClientIp, rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { readJsonObject } from "@/lib/server/requestBody";
import { refDetails } from "@/lib/server/chat/panelData";

/* Detalles de las referencias de una respuesta del asistente para sus tarjetas («Conjuro de nivel 1 · XPHB» y un
   resumen). Se vuelve a comprobar el acceso a cada libro, igual que en la vista previa: lo que ya no puede usar no sale.
   Cuerpo: { refs: [{ book, key, kind }], campaign? }. */
export async function POST(req: NextRequest) {
  const user = await sessionOf(req);
  const limited = await rateLimit("assistant_refs", user?.id ?? getClientIp(req), 300, 3600);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  let body: Record<string, unknown>;
  try {
    body = await readJsonObject(req);
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const refs = (Array.isArray(body.refs) ? body.refs : [])
    .filter((r): r is { book: string; key: string; kind: string } =>
      !!r && typeof r === "object" && typeof r.book === "string" && typeof r.key === "string" && typeof r.kind === "string")
    .map((r) => ({ book: r.book, key: r.key, kind: r.kind }));
  const campaign = typeof body.campaign === "string" && body.campaign ? body.campaign : undefined;
  const details = await refDetails(user?.id ?? null, refs, campaign);
  return NextResponse.json({ details }, { headers: { "Cache-Control": "private, no-store" } });
}
