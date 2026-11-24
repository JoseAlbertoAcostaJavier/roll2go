import Link from "next/link";
import { ArrowRight } from "lucide-react";
import NewsCover from "@/app/components/news/NewsCover";
import LocalDate from "@/app/components/ui/LocalDate";
import type { NewsCardData } from "@/lib/shared/news";

/* Tarjeta de una noticia: portada panorámica, fecha, título, resumen y «Leer más». Toda la tarjeta es un enlace (el
   título da su nombre); `href` permite usarla como vista previa sin enlace en el editor. */
export default function NewsCard({
  news,
  href = `/news/${news.id}`,
  wide = false,
}: {
  news: NewsCardData;
  href?: string | null;
  /** Destacada a todo el ancho (portada a la izquierda y texto a la derecha desde tableta): cuando es la única noticia. */
  wide?: boolean;
}) {
  const body = (
    <>
      <NewsCover
        url={news.coverUrl}
        focus={news.coverFocus}
        className={wide ? "border-b border-line md:border-b-0 md:border-r" : "border-b border-line"}
      />
      <div className={`flex flex-1 flex-col ${wide ? "p-5 sm:p-7 md:justify-center" : "p-4 sm:p-5"}`}>
        <span className="text-meta font-semibold text-muted">
          <LocalDate iso={news.publishedAt} withTime={false} />
        </span>
        <h3 className={`mt-1 line-clamp-2 font-heading font-bold leading-snug text-fg ${wide ? "text-xl sm:text-2xl" : "text-lg"}`}>{news.title}</h3>
        {news.excerpt && <p className={`mt-2 text-sm text-muted ${wide ? "line-clamp-4 sm:text-base" : "line-clamp-3"}`}>{news.excerpt}</p>}
        <span className={`${wide ? "md:mt-0 md:pt-5" : ""} mt-auto flex items-center gap-1.5 pt-4 font-heading text-sm font-bold text-brand-soft`}>
          Leer más
          <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
        </span>
      </div>
    </>
  );
  const box = `group flex h-full flex-col overflow-hidden rounded-xl border border-line bg-panel transition-colors ${
    wide ? "md:grid md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""
  }`;
  if (!href) return <article className={box}>{body}</article>;
  return (
    <article className="h-full">
      <Link href={href} className={`${box} hover:border-line-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft`}>
        {body}
      </Link>
    </article>
  );
}
