import { NextRequest } from "next/server";
import { portraitByKey } from "@/lib/server/characters/foundryExport";
import { answerWithKey, preflight } from "@/lib/server/foundryCors";

export const OPTIONS = () => preflight();

// El retrato del personaje, con la clave de su enlace { characterId, key }
export const POST = (req: NextRequest) =>
  answerWithKey(req, portraitByKey, ({ body, contentType }) =>
    new Response(new Uint8Array(body), { headers: { "Content-Type": contentType, "X-Content-Type-Options": "nosniff" } }));
