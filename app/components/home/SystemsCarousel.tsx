import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Carousel from "@/app/components/ui/Carousel";
import CoverCard from "@/app/components/ui/CoverCard";
import { isSystemAvailable, system, systemHref } from "@/lib/utils/systems";

// Orden del carrusel: primero lo que ya se puede usar; después, lo que llegará
const UPCOMING_ORDER = ["dnd-5", "pf2", "Vampiro-5", "coc-7e", "dcc"];

const rank = (id: string) => (UPCOMING_ORDER.includes(id) ? UPCOMING_ORDER.indexOf(id) : UPCOMING_ORDER.length);
const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold";

/* «Explora los sistemas»: un carrusel de portadas. Solo los sistemas disponibles enlazan a su página; los que llegarán
   más adelante conservan su ilustración (apenas atenuada) y llevan «Próximamente», sin enlace. Se asoma solo un
   borde de la siguiente tarjeta, para invitar a deslizar sin dejar texto cortado a la vista. */
export default function SystemsCarousel() {
  const available = system.filter(isSystemAvailable);
  const upcoming = system
    .filter((s) => !isSystemAvailable(s))
    .sort((a, b) => rank(a.id) - rank(b.id));
  return (
    <section aria-labelledby="systems-title" className="mx-auto max-w-320 px-5 pt-16 sm:pt-20">
      <Carousel
        label="sistemas"
        itemClass="w-[80%] sm:w-[42%] lg:w-[calc((100%-4rem)/4.18)]"
        heading={
          <>
            <h2 id="systems-title" className="font-heading text-2xl font-bold sm:text-3xl">Explora los sistemas</h2>
            <p className="mt-1 text-muted">Descubre mundos, reglas y nuevas aventuras.</p>
          </>
        }
        action={
          <Link href="/systems" className="mr-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
            Ver todos los sistemas <ArrowRight size={14} aria-hidden="true" />
          </Link>
        }
      >
        {[...available, ...upcoming].map((s) => {
          const href = systemHref(s);
          return (
            <CoverCard
              key={s.id}
              image={s.image}
              imagePosition="object-[70%_center]"
              href={href}
              muted={!href}
              title={
                <>
                  <span className="sr-only">{s.name}</span>
                  {s.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.logo} alt="" aria-hidden="true" className="h-10 w-auto max-w-full" />
                  ) : (
                    <span aria-hidden="true" className="block font-display text-2xl leading-tight">{s.title}</span>
                  )}
                </>
              }
              subtitle={s.edition}
              text={s.text}
              badge={
                href ? (
                  <span className={`${pill} bg-brand text-white`}>Disponible</span>
                ) : (
                  <span className={`${pill} border border-line-strong bg-surface/85 text-muted`}>Próximamente</span>
                )
              }
            />
          );
        })}
      </Carousel>
    </section>
  );
}
