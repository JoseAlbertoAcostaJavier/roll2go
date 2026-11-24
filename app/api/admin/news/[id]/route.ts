import { NextRequest, NextResponse } from "next/server";
import { requireAdminApi } from "@/lib/server/admin/adminApi";
import { deleteNews, saveNews } from "@/lib/server/news/news";
import { failureResponse } from "@/lib/server/result";
import { rateLimit, tooManyRequests } from "@/lib/server/rateLimit";

type Ctx = { params: Promise<{ id: string }> };

// Guardar cambios de una publicación (multipart, como al crearla). Editar no vuelve a enviar el aviso.
export async function PATCH(req: NextRequest, { params }: Ctx) {
  const ctx = await requireAdminApi(req);
  if (ctx.error) return ctx.error;
  const { id } = await params;

  const limited = await rateLimit("news-write", ctx.session.id, 60, 60 * 60);
  if (!limited.ok) return tooManyRequests(limited.retryAfter);

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Petición no válida." }, { status: 400 });
  }
  const result = await saveNews(ctx.session.id, id, form);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json(result);
}

// Borrar la publicación, su portada y las notificaciones que la anunciaban
export async function DELETE(req: NextRequest, { params }: Ctx) {
  const ctx = await requireAdminApi(req);
  if (ctx.error) return ctx.error;
  const { id } = await params;
  const result = await deleteNews(id);
  if (!result.ok) return failureResponse(result);
  return NextResponse.json({ ok: true });
}
