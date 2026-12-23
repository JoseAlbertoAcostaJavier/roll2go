import { NextRequest, NextResponse } from "next/server";
import { sessionOf } from "@/lib/server/campaigns/campaignApi";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";
import { saveImport } from "@/lib/server/books/bookImport";
import { failureResponse } from "@/lib/server/result";

// Importa un archivo de 5etools en un libro propio: `file`, `selected` y `useNew` (listas de claves), y `bookId` o `name` y `edition`
export async function POST(req: NextRequest) {
  const session = await sessionOf(req);
  if (!session)
    return NextResponse.json({ error: "No has iniciado sesión." }, { status: 401 });

  const limited = await rateLimit("book_import", session.id, 20, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  const form = await req.formData().catch(() => null);
  if (!form) return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  const result = await saveImport(session.id, form);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ id: result.id, written: result.written, replaced: result.replaced }, { status: 201 });
}
