import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Carousel from "@/app/components/ui/Carousel";
import NewsCard from "@/app/components/news/NewsCard";
import type { NewsCardData } from "@/lib/shared/news";

const all = (
  <Link href="/news" className="mr-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
    Ver todas <ArrowRight size={14} aria-hidden="true" />
  </Link>
);

/* «Noticias y actualizaciones» del Inicio (público y con sesión): las publicaciones oficiales más recientes. La
   distribución depende de cuántas haya, para no dejar huecos vacíos:
   - una: destacada a todo el ancho, con la portada a la izquierda;
   - dos: en dos columnas;
   - tres o más: carrusel (flechas solo si hay algo oculto).
   El historial completo está en /news («Ver todas»). Sin noticias publicadas no se pinta nada (nunca tarjetas de
   relleno). */
export default function PlatformUpdates({ items }: { items: NewsCardData[] }) {
  if (!items.length) return null;
  const heading = (
    <>
      <h2 id="updates-title" className="font-heading text-2xl font-bold sm:text-3xl">Noticias y actualizaciones</h2>
      <p className="mt-1 text-muted">Lo último de Roll2Go: novedades, mejoras y avisos.</p>
    </>
  );
  return (
    <section aria-labelledby="updates-title" className="mx-auto max-w-app px-5 py-14">
      {items.length >= 3 ? (
        <Carousel label="noticias" itemClass="w-[85%] sm:w-[46%] lg:w-[calc((100%-2rem)/3)]" heading={heading} action={all}>
          {items.map((n) => <NewsCard key={n.id} news={n} />)}
        </Carousel>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
            <div className="min-w-0">{heading}</div>
            {all}
          </div>
          {items.length === 1 ? (
            <NewsCard news={items[0]} wide />
          ) : (
            <ul className="grid gap-4 md:grid-cols-2">
              {items.map((n) => (
                <li key={n.id} className="min-w-0">
                  <NewsCard news={n} />
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
