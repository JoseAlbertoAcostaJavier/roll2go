import { NextRequest, NextResponse } from "next/server";
import { exportByKey } from "@/lib/server/characters/foundryExport";
import { answerWithKey, preflight } from "@/lib/server/foundryCors";

export const OPTIONS = () => preflight();

// El personaje para el módulo de FoundryVTT, con la clave de su enlace { characterId, key }
export const POST = (req: NextRequest) =>
  answerWithKey(req, (id, key) => exportByKey(id, key, req.nextUrl.origin), ({ data }) => NextResponse.json(data));
