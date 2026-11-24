import Carousel from "@/app/components/ui/Carousel";
import NewsCard from "@/app/components/news/NewsCard";
import type { NewsCardData } from "@/lib/shared/news";

/* «Noticias y actualizaciones» del Inicio (público y con sesión): las publicaciones oficiales más recientes en un
   carrusel con flechas siempre a la vista, como forma de recorrerlas (el listado completo sigue en
   /news, enlazado desde cada noticia). Sin noticias publicadas no se pinta nada (nunca tarjetas de relleno). */
export default function PlatformUpdates({ items }: { items: NewsCardData[] }) {
  if (!items.length) return null;
  return (
    <section aria-labelledby="updates-title" className="mx-auto max-w-320 px-5 py-14">
      <Carousel
        label="noticias"
        itemClass="w-[85%] sm:w-[46%] lg:w-[calc((100%-2rem)/3)]"
        heading={
          <>
            <h2 id="updates-title" className="font-heading text-2xl font-bold sm:text-3xl">Noticias y actualizaciones</h2>
            <p className="mt-1 text-muted">Lo último de Roll2Go: novedades, mejoras y avisos.</p>
          </>
        }
        controls="always"
      >
        {items.map((n) => <NewsCard key={n.id} news={n} />)}
      </Carousel>
    </section>
  );
}
