import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import NewsEditor from "@/app/components/admin/NewsEditor";
import { pageTitle } from "@/app/components/ui/formStyles";
import { requireAdmin } from "@/lib/server/auth/currentUser";

export const metadata: Metadata = { title: "Nueva publicación" };

export default async function NewNewsPage() {
  await requireAdmin(); // a quien no es administrador le da 404
  // Fecha de la vista previa: la de cada visita (página dinámica)
  const today = new Date().toISOString();
  return (
    <div className="mx-auto max-w-4xl px-5 py-10">
      <Link href="/admin/announcements" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={15} aria-hidden="true" /> Avisos y noticias
      </Link>
      <h1 className={`${pageTitle} mb-6 mt-2`}>Nueva publicación</h1>
      <NewsEditor today={today} />
    </div>
  );
}
