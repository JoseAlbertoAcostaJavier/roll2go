import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isSystemAvailable, system, systemHref, type System } from "@/lib/utils/systems";

/* Tarjeta grande de un sistema que ya se puede usar: la ilustración a la derecha y el texto a la izquierda. */
function PlayableCard({ s, href }: { s: System; href: string }) {
  return (
    <Link
      href={href}
      className="group relative flex min-h-80 overflow-hidden rounded-xl border border-line-strong bg-surface shadow-lg transition duration-300 hover:-translate-y-1 hover:border-brand hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand motion-reduce:transition-none motion-reduce:hover:translate-y-0 lg:min-h-96"
    >
      <Image
        src={s.image}
        alt=""
        fill
        sizes="(min-width: 1280px) 1240px, 100vw"
        className="object-cover object-right transition duration-500 ease-out group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transition-none"
      />
      {/* La tarjeta recorta parte del degradado de la imagen: este asegura que el texto se lea */}
      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-r from-surface from-25% via-surface/70 via-45% to-transparent to-70% max-sm:via-surface/85 max-sm:to-surface/40" />

      <div className="relative flex max-w-[min(100%,28rem)] flex-col items-start p-6 sm:max-w-[55%] lg:p-10">
        <h3>
          <span className="sr-only">{s.name}</span>
          <span aria-hidden="true" className="block">
            {s.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.logo} alt="" className="h-14 w-auto max-w-full lg:h-18" />
            ) : (
              <span className="block font-display text-3xl leading-tight text-fg lg:text-4xl">{s.title}</span>
            )}
            <span className="mt-2 block font-display text-2xl leading-none text-fg lg:text-3xl">{s.edition}</span>
          </span>
        </h3>
        <span aria-hidden="true" className="mt-4 h-0.5 w-14 shrink-0 bg-brand" />
        <p className="mt-4 text-sm leading-relaxed text-fg sm:text-base">{s.text}</p>
        <span className="mt-auto flex items-center gap-2 pt-6 font-heading text-sm font-bold text-brand-soft">
          <span className="border-b-2 border-brand pb-0.5">Explorar sistema</span>
          <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-1.5 motion-reduce:transition-none" />
        </span>
      </div>
    </Link>
  );
}

/* Tarjeta compacta de un sistema que llegará más adelante: la ilustración atenuada (se reconoce, pero no compite con
   los que ya se pueden usar) y el logotipo o el nombre con su edición. No enlaza a nada. */
function UpcomingCard({ s }: { s: System }) {
  return (
    <li className="relative flex h-36 overflow-hidden rounded-xl border border-line bg-surface sm:h-40">
      <Image src={s.image} alt="" fill sizes="(min-width: 1024px) 20vw, 50vw" className="object-cover object-right opacity-60 saturate-75" />
      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-surface from-15% via-surface/60 via-50% to-transparent" />
      <div className="relative mt-auto p-3 sm:p-4">
        <h3>
          <span className="sr-only">{s.name}</span>
          <span aria-hidden="true" className="block">
            {s.logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.logo} alt="" className="h-7 w-auto max-w-full opacity-90 sm:h-8" />
            ) : (
              <span className="block font-display text-lg leading-tight text-fg sm:text-xl">{s.title}</span>
            )}
            <span className="mt-1 block text-meta text-muted">{s.edition}</span>
          </span>
        </h3>
      </div>
    </li>
  );
}

/* Sistemas: «Juega ahora» con los que ya tienen creador (destacados) y «Próximos sistemas», más compactos. */
export default function SystemsGrid() {
  const playable = system.filter(isSystemAvailable);
  const upcoming = system.filter((s) => !isSystemAvailable(s));
  return (
    <section id="sistemas" aria-labelledby="systems-title" className="scroll-mt-6 pb-16">
      <h2 id="systems-title" className="mb-5 font-heading text-2xl font-bold">Juega ahora</h2>
      <div className="grid gap-5">
        {playable.map((s) => {
          const href = systemHref(s);
          return href ? <PlayableCard key={s.id} s={s} href={href} /> : null;
        })}
      </div>

      {upcoming.length > 0 && (
        <>
          <h2 className="mb-1 mt-10 font-heading text-xl font-bold">Próximos sistemas</h2>
          <p className="mb-4 text-sm text-muted">Llegarán más adelante a Roll2Go.</p>
          <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
            {upcoming.map((s) => <UpcomingCard key={s.id} s={s} />)}
          </ul>
        </>
      )}
    </section>
  );
}
