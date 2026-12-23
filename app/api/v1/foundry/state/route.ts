import { NextRequest, NextResponse } from "next/server";
import { pushByKey } from "@/lib/server/characters/foundryPush";
import { answerWithKey, preflight } from "@/lib/server/foundryCors";

export const OPTIONS = () => preflight();

// «Actualizar Roll2Go» desde el módulo de FoundryVTT, con la clave de actualización: { characterId, key, base, changes }
export const POST = (req: NextRequest) =>
  answerWithKey(req, (_id, _key, body) => pushByKey(body), ({ updatedAt, added }) => NextResponse.json({ updatedAt, added }), { ownLimit: true });
