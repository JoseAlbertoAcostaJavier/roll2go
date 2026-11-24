import type { NextRequest } from "next/server";
import type { DraftInput } from "@/lib/server/characters/drafts";
import { readJsonObject } from "@/lib/server/requestBody";

/** Cuerpo JSON de un borrador; null si no es un objeto. El servicio comprueba cada campo. */
export async function draftInputOf(req: NextRequest): Promise<DraftInput | null> {
  let body: unknown;
  try {
    body = await readJsonObject(req);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const b = body as Record<string, unknown>;
  return {
    system: b.system, campaign: b.campaign, books: b.books, data: b.data, name: b.name, line: b.line,
    classIcon: b.classIcon, stepsDone: b.stepsDone, stepsTotal: b.stepsTotal,
  };
}
