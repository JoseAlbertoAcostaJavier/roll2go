import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import type { CardImage } from "@/app/components/home/homeImages";

/* Cabecera común de las páginas (DESIGN.md §7.6). Un solo H1 por página, con tres variantes:
   - «banner»: secciones de primer nivel (Personajes, Campañas, Social, Sistemas). Es el Inicio en pequeño: banda a todo
     el ancho con el color y la ilustración de la tarjeta de esa sección (SECTION_ART), compacta (≈140 px) y sin piedra.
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

      {/* Compacta (≈140 px): el título, una línea de descripción y la acción; el retrato de la sección sigue a la derecha
          pero ya no ocupa media pantalla ni empuja el contenido (auditoría UI/UX 30-11, G-05). Sin remate de piedra: es la
          firma de las portadas del Inicio. */}
      <div className="mx-auto flex max-w-app flex-col gap-4 px-5 py-6 [text-shadow:0_1px_12px_rgb(0_0_0/0.45)] sm:min-h-36 sm:flex-row sm:items-center sm:justify-between sm:py-7">
        <div className="min-w-0">
          {breadcrumb ?? (back && <BackLink {...back} />)}
          <h1
            id={titleId}
            className="text-balance font-heading text-[2rem] font-extrabold leading-tight text-fg wrap-anywhere"
          >
            {title}
          </h1>
          {description && <p className="mt-1.5 max-w-[60ch] text-pretty text-fg/85">{description}</p>}
        </div>
        {/* Las acciones quedan a la izquierda del retrato, que ocupa el extremo derecho */}
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-3 [text-shadow:none] sm:mr-[min(22rem,30vw)]">{actions}</div>}
      </div>
    </header>
  );
}

/* Contenedor de página: un ancho por tipo de contenido, en vez de uno distinto en cada página.
   - wide (1280px): el del Inicio; listas, rejillas y catálogos.
   - form (1024px): formularios y Ajustes, con columna lateral.
   - read (672px): listas de lectura de una columna (notificaciones). */
const WIDTHS = { wide: "max-w-app", form: "max-w-form", read: "max-w-read" } as const;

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
