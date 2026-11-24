import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

type Feature = {
  area: string;
  title: string;
  text: string;
  cta: string;
  href: string;
  image: string;
  /** Color de ambiente sobre la ilustración (solo la tiñe; botones y enlaces siguen siendo de la marca). */
  tint: string;
};

const FEATURES: Feature[] = [
  {
    area: "Personajes",
    title: "Dales vida a tus héroes",
    text: "Especie, clase, trasfondo y conjuros, paso a paso y con las reglas a mano.",
    cta: "Crear personaje",
    href: "/characters/new",
    image: "/assets/class-portraits/warlock.webp",
    tint: "from-[#2a1c4a]/70",
  },
  {
    area: "Campañas",
    title: "Dirige tu próxima historia",
    text: "Fija la próxima sesión, reúne al grupo y lleva el diario y el foro de la mesa.",
    cta: "Crear campaña",
    href: "/campaigns/new",
    image: "/assets/class-portraits/fighter.webp",
    tint: "from-[#4a1418]/70",
  },
  {
    area: "Comunidad",
    title: "Encuentra a tu grupo",
    text: "Añade a tus amigos, escribíos mensajes y enseña tus personajes en tu perfil.",
    cta: "Explorar Social",
    href: "/social",
    image: "/assets/class-portraits/ranger.webp",
    tint: "from-[#123a2a]/70",
  },
];

/* Las tres áreas de Roll2Go en tarjetas ilustradas grandes que montan sobre el borde inferior de la portada. El texto va
   sobre la ilustración con un degradado inferior; cada tarjeta tiene su ambiente de color. Toda la tarjeta es un enlace
   (sin sesión, la app pide entrar y vuelve aquí). */
export default function FeatureCards() {
  return (
    <section aria-labelledby="features-title" className="relative z-10 mx-auto -mt-14 max-w-320 px-5 sm:-mt-16">
      <h2 id="features-title" className="sr-only">Qué puedes hacer en Roll2Go</h2>
      <ul className="grid gap-4 md:grid-cols-3 md:gap-5">
        {FEATURES.map((f) => (
          <li key={f.area}>
            <Link
              href={f.href}
              className="group relative flex h-72 flex-col justify-end overflow-hidden rounded-xl border border-line-strong bg-panel transition-colors hover:border-fg/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft sm:h-80 lg:h-96"
            >
              <Image
                src={f.image}
                alt=""
                fill
                sizes="(min-width: 768px) 33vw, 100vw"
                className="object-cover object-[center_18%] transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
              />
              <span aria-hidden="true" className={`absolute inset-0 bg-linear-to-b ${f.tint} to-transparent to-60%`} />
              <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-surface from-12% via-surface/80 via-45% to-transparent to-75%" />
              <span className="relative p-5 lg:p-6">
                <span className="text-meta font-bold uppercase tracking-[0.14em] text-muted">{f.area}</span>
                <span className="mt-1 block font-heading text-2xl font-extrabold leading-tight text-fg">{f.title}</span>
                <span className="mt-2 block text-sm text-fg/80">{f.text}</span>
                <span className="mt-4 flex items-center gap-1.5 font-heading text-sm font-bold uppercase tracking-wide text-brand-soft">
                  {f.cta}
                  <ArrowRight size={15} aria-hidden="true" className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
