import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import Carousel from "@/app/components/ui/Carousel";
import CoverCard from "@/app/components/ui/CoverCard";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import { isSystemAvailable, system, systemHref } from "@/lib/utils/systems";

// Orden del carrusel: primero lo que ya se puede usar; después, lo que llegará
const UPCOMING_ORDER = ["dnd-5", "pf2", "Vampiro-5", "coc-7e", "dcc"];

const rank = (id: string) => (UPCOMING_ORDER.includes(id) ? UPCOMING_ORDER.indexOf(id) : UPCOMING_ORDER.length);
const pill = "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold";

/* «Explora los sistemas». Lo que ya se puede usar va primero y en grande, con sus dos acciones (explorar las reglas y
   crear un personaje); lo que llegará más adelante, en un carrusel aparte «En desarrollo», con su ilustración apenas
   atenuada y sin enlace. Antes todas las tarjetas eran iguales y el único sistema jugable se perdía entre cinco
   «Próximamente» (auditoría UI/UX 30-11, HOME-05). */
export default function SystemsCarousel() {
  const available = system.filter(isSystemAvailable);
  const upcoming = system
    .filter((s) => !isSystemAvailable(s))
    .sort((a, b) => rank(a.id) - rank(b.id));
  return (
    <section aria-labelledby="systems-title" className="mx-auto max-w-app px-5 pt-16 sm:pt-20">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="systems-title" className="font-heading text-2xl font-bold sm:text-3xl">Explora los sistemas</h2>
          <p className="mt-1 text-muted">Descubre mundos, reglas y nuevas aventuras.</p>
        </div>
        <Link href="/systems" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
          Ver todos los sistemas <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>

      <ul className="grid gap-4">
        {available.map((s) => {
          const href = systemHref(s);
          return (
            <li key={s.id} className="relative isolate overflow-hidden rounded-xl border border-line-strong bg-panel">
              <Image src={s.image} alt="" fill sizes="(min-width: 1280px) 1240px, 100vw" className="-z-10 object-cover object-[70%_center]" />
              <span aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-t from-surface via-surface/85 to-surface/30 md:bg-linear-to-r md:from-surface md:from-30% md:via-surface/80 md:to-transparent" />
              <div className="flex min-h-72 max-w-xl flex-col justify-end gap-3 p-6 sm:p-8">
                <span className={`${pill} w-fit bg-brand text-white`}>Disponible</span>
                <h3 className="text-fg">
                  <span className="sr-only">{s.name}</span>
                  {s.logo ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={s.logo} alt="" aria-hidden="true" className="h-14 w-auto max-w-full" />
                  ) : (
                    <span aria-hidden="true" className="block font-display text-4xl leading-tight">{s.title}</span>
                  )}
                </h3>
                {s.edition && <p className="text-meta font-semibold text-muted">{s.edition}</p>}
                {s.text && <p className="text-fg/90">{s.text}</p>}
                <div className="mt-1 flex flex-wrap gap-3">
                  <Link href={`/characters/new?system=${encodeURIComponent(s.id)}`} className={primaryButton}>Crear personaje</Link>
                  {href && <Link href={href} className={secondaryButton}>Explorar las reglas</Link>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {upcoming.length > 0 && (
        <div className="mt-8">
          <Carousel
            label="sistemas en desarrollo"
            itemClass="w-[70%] sm:w-[36%] lg:w-[calc((100%-5rem)/5.2)]"
            heading={
              <>
                <h3 className="font-heading text-lg font-bold text-fg">En desarrollo</h3>
                <p className="mt-0.5 text-sm text-muted">Sistemas que llegarán a Roll2Go.</p>
              </>
            }
          >
            {upcoming.map((s) => (
              <CoverCard
                key={s.id}
                image={s.image}
                imagePosition="object-[70%_center]"
                muted
                title={
                  <>
                    <span className="sr-only">{s.name}</span>
                    {s.logo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={s.logo} alt="" aria-hidden="true" className="h-9 w-auto max-w-full" />
                    ) : (
                      <span aria-hidden="true" className="block font-display text-xl leading-tight">{s.title}</span>
                    )}
                  </>
                }
                subtitle={s.edition}
                badge={<span className={`${pill} border border-line-strong bg-surface/85 text-muted`}>Próximamente</span>}
              />
            ))}
          </Carousel>
        </div>
      )}
    </section>
  );
}
