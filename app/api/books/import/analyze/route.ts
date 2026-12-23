import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { analyzeImport } from "@/lib/server/books/bookImport";
import { failureResponse } from "@/lib/server/result";

// Revisa un archivo de 5etools sin guardar nada: `file` y, si se va a añadir a un libro propio, `bookId`
export async function POST(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_import_analyze", session.id, 40, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  const result = await analyzeImport(session.id, form);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ preview: result.preview });
}
