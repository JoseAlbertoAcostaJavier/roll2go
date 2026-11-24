import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/server/admin/adminApi";
import { saveNews } from "@/lib/server/news/news";
import { failureResponse } from "@/lib/server/result";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";

// Crear una publicación (multipart: campos del editor y, si la hay, la portada). Solo administradores (404 al resto).
export async function POST(req: NextRequest) {
  const ctx = await requireAdminApi(req);
  if (ctx.error) return ctx.error;

  const limited = await rateLimit("news-write", ctx.session.id, 60, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const result = await saveNews(ctx.session.id, null, form);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json(result, { status: 201 });
}
