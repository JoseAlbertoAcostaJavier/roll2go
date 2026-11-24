import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import AnnouncementForm from "@/app/components/admin/AnnouncementForm";
import NewsAdminList from "@/app/components/admin/NewsAdminList";
import { pageTitle, primaryButton } from "@/app/components/ui/formStyles";
import { requireAdmin } from "@/lib/server/auth/currentUser";
import { listAdminNews } from "@/lib/server/news/news";

export const metadata: Metadata = { title: "Avisos de Roll2Go" };

/* Avisos y noticias oficiales: las publicaciones (borradores, publicadas y archivadas) con sus canales, y el aviso
   rápido de solo texto de siempre, que envía una notificación a todos sin crear publicación. */
export default async function AnnouncementsPage() {
  await requireAdmin(); // a quien no es administrador le da 404
  const items = await listAdminNews();
  // eslint-disable-next-line react-hooks/purity -- página dinámica: se compara con la hora de cada visita
  const now = Date.now();
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className={pageTitle}>Avisos de Roll2Go</h1>
          <p className="mt-1 max-w-[60ch] text-muted">
            Publicaciones oficiales: aparecen en Noticias y actualizaciones, se envían como notificación o ambas cosas.
          </p>
        </div>
        <Link href="/admin/announcements/new" className={primaryButton}>
          <Plus size={18} aria-hidden="true" /> Nueva publicación
        </Link>
      </div>

      <h2 className="sr-only">Publicaciones</h2>
      <NewsAdminList items={items} now={now} />

      <section aria-labelledby="quick-title" className="mt-12">
        <h2 id="quick-title" className="font-heading text-xl font-bold">Aviso rápido</h2>
        <p className="mb-4 mt-1 text-sm text-muted">
          Solo texto, sin publicación: llega a la campana de todos los usuarios verificados y no aparece en Noticias.
        </p>
        <AnnouncementForm />
      </section>
    </div>
  );
}
