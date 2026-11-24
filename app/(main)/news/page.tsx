import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import NewsCard from "@/app/components/news/NewsCard";
import { pageTitle } from "@/app/components/ui/formStyles";
import { listPublicNews } from "@/lib/server/news/news";

export const metadata: Metadata = { title: "Noticias y actualizaciones" };

/* Todas las noticias públicas de Roll2Go (las más recientes primero), para visitantes y usuarios. */
export default async function NewsListPage() {
  const items = await listPublicNews(60);
  return (
    <div className="mx-auto max-w-320 px-5 py-10">
      <Link href="/" className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-fg">
        <ArrowLeft size={15} aria-hidden="true" /> Volver a Inicio
      </Link>
      <h1 className={`${pageTitle} mt-2`}>Noticias y actualizaciones</h1>
      <p className="mt-1 max-w-[60ch] text-muted">Novedades, mejoras y avisos oficiales de Roll2Go.</p>
      {items.length ? (
        <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((n) => (
            <li key={n.id}>
              <NewsCard news={n} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-8 rounded-xl border border-line bg-panel p-6 text-muted">Todavía no hay noticias publicadas.</p>
      )}
    </div>
  );
}
