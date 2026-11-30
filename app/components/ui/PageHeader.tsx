import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { HERO_STONE, type CardImage } from "@/app/components/home/homeImages";

/* Cabecera común de las páginas (DESIGN.md §7.6). Un solo H1 por página, con tres variantes:
   - «banner»: secciones de primer nivel (Personajes, Campañas, Social, Sistemas). Es el Inicio en pequeño: banda a todo
     el ancho con el color y la ilustración de la tarjeta de esa sección (SECTION_ART) y el remate de piedra abajo.
     Va fuera de PageShell, porque ocupa todo el ancho.
   - «standard»: subpáginas, formularios y catálogos. Enlace de vuelta o migas, título de 32px, descripción y acciones.
   - «compact»: superficies de uso rápido (mensajes, ficha): una línea, sin descripción.
   No lleva etiquetas encima del título: el título se basta solo; la orientación la da el enlace de vuelta o las migas. */

type Back = { href: string; label: string };

type Props = {
  title: ReactNode;
  description?: ReactNode;
  /** Acciones de la página (la principal en rojo, como mucho una). */
  actions?: ReactNode;
  /** Enlace de vuelta al nivel anterior («‹ Mis campañas»). */
  back?: Back;
  /** Migas propias, en lugar de `back` (catálogos de un sistema). */
  breadcrumb?: ReactNode;
  /** id del H1, para `aria-labelledby` de secciones que lo citen. */
  titleId?: string;
  className?: string;
};

export default function PageHeader(props: Props & ({ variant: "banner"; art: CardImage } | { variant?: "standard" | "compact" })) {
  if (props.variant === "banner") return <BannerHeader {...props} />;
  const { title, description, actions, back, breadcrumb, titleId, className = "", variant = "standard" } = props;
  const compact = variant === "compact";
  return (
    <header className={`${compact ? "mb-4" : "mb-8"} ${className}`}>
      {breadcrumb ?? (back && <BackLink {...back} />)}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <h1
            id={titleId}
            className={`text-balance font-heading font-extrabold leading-tight text-fg wrap-anywhere ${compact ? "text-2xl" : "text-[2rem]"}`}
          >
            {title}
          </h1>
          {description && !compact && <p className="mt-2 max-w-[60ch] text-pretty text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
      </div>
    </header>
  );
}

function BackLink({ href, label }: Back) {
  return (
    <Link href={href} className="mb-2 inline-flex min-h-10 items-center gap-1 text-sm text-muted transition-colors hover:text-fg">
      <ChevronLeft size={16} aria-hidden="true" /> {label}
    </Link>
  );
}

function BannerHeader({ title, description, actions, back, breadcrumb, titleId, className = "", art }: Props & { art: CardImage }) {
  const { base, light, shade } = art.theme;
  const vars = { "--ph-base": base, "--ph-light": light, "--ph-shade": shade } as CSSProperties;
  return (
    <header className={`page-banner ${className}`} style={vars}>
      <div className="page-banner__art" aria-hidden="true">
        <Image src={art.src} alt="" fill preload sizes="(min-width: 640px) 60rem, 100vw" className={`object-cover ${art.position}`} />
      </div>
      <div className="page-banner__shade" aria-hidden="true" />

      <div className="mx-auto flex max-w-320 flex-col justify-center px-5 pb-16 pt-8 [text-shadow:0_1px_12px_rgb(0_0_0/0.45)] sm:min-h-72 sm:pb-20 sm:pt-10">
        {breadcrumb ?? (back && <BackLink {...back} />)}
        <h1
          id={titleId}
          className="max-w-[20ch] text-balance font-heading text-[clamp(2.25rem,4.4vw,3.25rem)] font-extrabold leading-[1.06] text-fg wrap-anywhere"
        >
          {title}
        </h1>
        {description && <p className="mt-3 max-w-[52ch] text-pretty text-base text-fg/85 sm:text-lg">{description}</p>}
        {actions && <div className="mt-6 flex flex-wrap items-center gap-3 [text-shadow:none]">{actions}</div>}
      </div>

      {/* Remate de piedra, como en las portadas del Inicio */}
      <div aria-hidden="true" className="absolute inset-x-0 -bottom-2 h-9">
        <Image src={HERO_STONE} alt="" fill sizes="100vw" className="object-cover" />
      </div>
    </header>
  );
}

/* Contenedor de página: un ancho por tipo de contenido, en vez de uno distinto en cada página.
   - wide (1280px): el del Inicio; listas, rejillas y catálogos.
   - form (1024px): formularios y Ajustes, con columna lateral.
   - read (672px): listas de lectura de una columna (notificaciones). */
const WIDTHS = { wide: "max-w-320", form: "max-w-5xl", read: "max-w-2xl" } as const;

export function PageShell({
  width = "wide",
  /** Tras una banda la página empieza más cerca: la banda ya separa. */
  afterBanner = false,
  className = "",
  children,
}: {
  width?: keyof typeof WIDTHS;
  afterBanner?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return <div className={`mx-auto ${WIDTHS[width]} px-5 ${afterBanner ? "pb-10 pt-8" : "py-10"} ${className}`}>{children}</div>;
}
