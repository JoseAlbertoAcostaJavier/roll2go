import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";

/* Cabecera común de las páginas (DESIGN.md §7.6). Un solo H1 por página, con dos variantes:
   - «standard»: secciones, subpáginas, formularios y catálogos. Enlace de vuelta o migas, título de 32px, descripción y acciones.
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

export default function PageHeader(props: Props & { variant?: "standard" | "compact" }) {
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

/* Contenedor de página: un ancho por tipo de contenido, en vez de uno distinto en cada página.
   - wide (1280px): el del Inicio; listas, rejillas y catálogos.
   - form (1024px): formularios y Ajustes, con columna lateral.
   - read (672px): listas de lectura de una columna (notificaciones). */
const WIDTHS = { wide: "max-w-app", form: "max-w-form", read: "max-w-read" } as const;

export function PageShell({
  width = "wide",
  className = "",
  children,
}: {
  width?: keyof typeof WIDTHS;
  className?: string;
  children: ReactNode;
}) {
  return <div className={`mx-auto ${WIDTHS[width]} px-5 py-10 ${className}`}>{children}</div>;
}
