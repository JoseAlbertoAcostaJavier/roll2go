import type { CSSProperties } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { HOME_IMAGES, type CardImage } from "@/app/components/home/homeImages";

export type Feature = {
  /** Título grande de la tarjeta («Personajes»). */
  area: string;
  /** Frase corta bajo el título. */
  text: string;
  /** Dato propio en la tarjeta («9 activos»), sobre la frase. */
  stat?: string;
  cta: string;
  href: string;
  /** Ilustración, encuadre y colores (homeImages.ts). */
  art: CardImage;
};

/** Las tres áreas de la portada pública. */
export const PUBLIC_FEATURES: Feature[] = [
  {
    area: "Personajes",
    text: "Dale vida a tu héroe… o a tu villano.",
    cta: "Crear personaje",
    href: "/characters/new",
    art: HOME_IMAGES.publicCards.characters,
  },
  {
    area: "Campañas",
    text: "Fija la próxima sesión y reúne a tu grupo.",
    cta: "Crear campaña",
    href: "/campaigns/new",
    art: HOME_IMAGES.publicCards.campaigns,
  },
  {
    area: "Comunidad",
    text: "Encuentra a tu mesa y comparte tus historias.",
    cta: "Explorar Social",
    href: "/social",
    art: HOME_IMAGES.publicCards.community,
  },
];

/* Las tres áreas de Roll2Go en tarjetas apaisadas justo debajo del remate de piedra de la portada (DESIGN.md §7.15).
   Cada una tiene su color (fondo con un brillo arriba a la derecha) y su personaje a la derecha, con los bordes fundidos
   por una máscara y una sombra desde la izquierda y desde abajo para que el texto se lea. La ilustración deriva muy
   despacio, desfasada entre tarjetas; al pasar el ratón crece un poco y el borde se enciende con el color de acento.
   Los estilos viven en globals.css (`.feature-card`), porque las máscaras compuestas no caben en clases sueltas. Toda la
   tarjeta es un enlace (sin sesión, la app pide entrar y vuelve aquí). */
export default function FeatureCards({
  items = PUBLIC_FEATURES,
  label = "Qué puedes hacer en Roll2Go",
}: {
  items?: Feature[];
  /** Nombre de la sección para el lector de pantalla. */
  label?: string;
}) {
  return (
    <section className="relative z-10 mx-auto mt-8 max-w-app px-5 sm:mt-10">
      <h2 className="sr-only">{label}</h2>
      <ul className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-5">
        {items.map((f, i) => {
          const { base, light, shade, accent } = f.art.theme;
          const vars = {
            "--fc-base": base,
            "--fc-light": light,
            "--fc-shade": shade,
            "--fc-accent": accent,
            "--fc-delay": `${-6 * i}s`,
          } as CSSProperties;
          return (
            <li key={f.area}>
              <Link href={f.href} className="feature-card group" style={vars}>
                <span className="feature-card__media" aria-hidden="true">
                  <Image
                    src={f.art.src}
                    alt=""
                    width={1136}
                    height={720}
                    sizes="(min-width: 1024px) 40vw, 115vw"
                    quality={90}
                    className={`feature-card__art ${f.art.position}`}
                  />
                </span>
                <span className="feature-card__shade" aria-hidden="true" />
                <span className="relative z-[4] w-full p-6">
                  <span className="block font-heading text-[clamp(1.75rem,2.3vw,2.25rem)] font-extrabold uppercase leading-[1.1] tracking-tight text-white [text-shadow:0_2px_12px_rgb(0_0_0/0.25)]">
                    {f.area}
                  </span>
                  {f.stat && <span className="mt-2 block text-meta font-bold text-white/90">{f.stat}</span>}
                  <span className={`line-clamp-2 max-w-[18rem] text-sm leading-snug text-white/85 ${f.stat ? "mt-1" : "mt-2.5"} mb-4`}>{f.text}</span>
                  <span className="inline-flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.06em] text-(--fc-accent)">
                    {f.cta}
                    <span className="grid size-8 shrink-0 place-items-center rounded-full border border-current transition-colors group-hover:bg-white/10 group-focus-visible:bg-white/10">
                      <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
