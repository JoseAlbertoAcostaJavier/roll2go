import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { importCollection } from "@/lib/server/books/bookImport";

// La colección de 5etools entera; el navegador la filtra
export async function GET(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_import_collection", session.id, 120, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);
  return NextResponse.json(await importCollection(session.id));
}
