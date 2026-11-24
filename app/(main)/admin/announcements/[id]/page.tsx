import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import NewsEditor from "@/app/components/admin/NewsEditor";
import { pageTitle } from "@/app/components/ui/formStyles";
import { requireAdmin } from "@/lib/server/auth/currentUser";
import { getAdminNews } from "@/lib/server/news/news";

export const metadata: Metadata = { title: "Editar publicación" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ creada?: string; avisados?: string }> };

export default async function EditNewsPage({ params, searchParams }: Props) {
  await requireAdmin(); // a quien no es administrador le da 404
  const [{ id }, query] = await Promise.all([params, searchParams]);
  const post = await getAdminNews(id);
  if (!post) notFound();
  // Recién creada: el editor se monta de nuevo en esta dirección y muestra aquí el resultado
  const sent = Number(query.avisados);
  const notice =
    query.creada === "publicada"
      ? `Publicada.${Number.isFinite(sent) && query.avisados ? ` Aviso enviado a ${sent} ${sent === 1 ? "usuario" : "usuarios"}.` : ""}`
      : query.creada === "borrador"
        ? "Borrador guardado."
        : "";
  // Fecha de la vista previa: la de cada visita (página dinámica)
  const today = new Date().toISOString();
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Link href="/admin/announcements" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={15} aria-hidden="true" /> Avisos y noticias
      </Link>
      <h1 className={`${pageTitle} mb-6 mt-2`}>Editar publicación</h1>
      <NewsEditor initial={post} notice={notice} today={today} />
    </div>
  );
}
