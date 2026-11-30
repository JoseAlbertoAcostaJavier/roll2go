import Link from "next/link";
import { ArrowLeft, Eye, PenLine } from "lucide-react";
import Bbcode from "@/app/components/ui/Bbcode";
import LocalDate from "@/app/components/ui/LocalDate";
import NewsCover from "@/app/components/news/NewsCover";
import type { NewsArticleData } from "@/lib/shared/news";
import { NEWS_STATUS_LABEL } from "@/lib/shared/news";

/* Publicación en modo lectura (DESIGN.md §1.1, Read): columna de ~68 caracteres, título, fecha, portada y el contenido
   en Literata a través de Bbcode (el mismo render seguro del foro y del diario: sin HTML, solo enlaces http(s) y
   vídeos de los proveedores admitidos). */
export default function NewsArticle({ article, isAdmin }: { article: NewsArticleData; isAdmin: boolean }) {
  const preview = article.status !== "published" || !article.showInNews;
  const edited = new Date(article.updatedAt).getTime() - new Date(article.date).getTime() > 60 * 60 * 1000;
  return (
    <article className="mx-auto max-w-read px-5 py-8 sm:py-10">
      <nav aria-label="Volver" className="flex flex-wrap items-center justify-between gap-2">
        <Link href={article.showInNews && article.status === "published" ? "/news" : "/"} className="inline-flex min-h-10 items-center gap-1.5 text-sm text-muted hover:text-fg">
          <ArrowLeft size={15} aria-hidden="true" /> {article.showInNews && article.status === "published" ? "Todas las noticias" : "Volver a Inicio"}
        </Link>
        {isAdmin && (
          <Link href={`/admin/announcements/${article.id}`} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
            <PenLine size={15} aria-hidden="true" /> Editar
          </Link>
        )}
      </nav>

      {isAdmin && preview && (
        <p role="status" className="mt-4 flex items-start gap-2 rounded-md border border-line-strong bg-panel px-4 py-3 text-sm text-muted">
          <Eye size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-fg" />
          <span>
            <strong className="text-fg">Vista previa · {NEWS_STATUS_LABEL[article.status]}.</strong>{" "}
            {article.status === "published"
              ? "No aparece en Noticias: solo la ven los usuarios con sesión desde su notificación."
              : "Solo la ven los administradores."}
          </span>
        </p>
      )}

      <header className="mt-6">
        <h1 className="font-heading text-[clamp(1.9rem,4.5vw,2.75rem)] font-extrabold leading-tight text-fg">{article.title}</h1>
        <p className="mt-3 text-sm text-muted">
          Roll2Go · <LocalDate iso={article.date} withTime={false} />
          {edited && (
            <>
              {" "}· Actualizada el <LocalDate iso={article.updatedAt} withTime={false} />
            </>
          )}
        </p>
      </header>

      {article.coverUrl && (
        <NewsCover url={article.coverUrl} focus={article.coverFocus} eager className="mt-6 rounded-xl border border-line" />
      )}

      <div className="mx-auto mt-8 max-w-[68ch]">
        <Bbcode source={article.body} className="text-[1.0625rem] text-fg" variant="user" />
      </div>

      <footer className="mx-auto mt-12 max-w-[68ch] border-t border-line pt-6">
        <Link href={article.showInNews && article.status === "published" ? "/news" : "/"} className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
          <ArrowLeft size={15} aria-hidden="true" /> {article.showInNews && article.status === "published" ? "Ver todas las noticias" : "Volver a Inicio"}
        </Link>
      </footer>
    </article>
  );
}
