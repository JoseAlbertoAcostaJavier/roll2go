import type { Metadata } from "next";
import PageHeader from "@/app/components/ui/PageHeader";
import NewsCard from "@/app/components/news/NewsCard";
import { listPublicNews } from "@/lib/server/news/news";

export const metadata: Metadata = { title: "Noticias y actualizaciones" };

/* Todas las noticias públicas de Roll2Go (las más recientes primero), para visitantes y usuarios. */
export default async function NewsListPage() {
  const items = await listPublicNews(60);
  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <PageHeader back={{ href: "/", label: "Inicio" }} title="Noticias y actualizaciones" description="Novedades, mejoras y avisos oficiales de Roll2Go." />
      {items.length ? (
        <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((n) => (
            <li key={n.id}>
              <NewsCard news={n} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-line bg-panel p-6 text-muted">Todavía no hay noticias publicadas.</p>
      )}
    </div>
  );
}
