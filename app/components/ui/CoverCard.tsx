import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/* Tarjeta vertical tipo portada (3:4) para los carruseles de descubrimiento: la ilustración llena la tarjeta y el texto
   va abajo, sobre un degradado. Con `href` toda la tarjeta es un enlace; sin él es solo informativa (con `muted` se
   apaga un poco, sin parecer deshabilitada: el estado lo cuenta la etiqueta). Pensada para sistemas y, más adelante, para las
   creaciones de la comunidad. */
export default function CoverCard({
  image,
  imagePosition = "object-center",
  title,
  subtitle,
  text,
  badge,
  href,
  muted = false,
}: {
  image: string;
  /** Clase object-position de la ilustración (p. ej. `object-right`). */
  imagePosition?: string;
  /** Nombre (texto o logotipo); se pinta dentro de un h3. */
  title: ReactNode;
  subtitle?: ReactNode;
  text?: string;
  /** Etiqueta de estado («Disponible», «Próximamente»). */
  badge?: ReactNode;
  href?: string | null;
  muted?: boolean;
}) {
  const body = (
    <>
      <Image
        src={image}
        alt=""
        fill
        sizes="(min-width: 1024px) 22vw, (min-width: 640px) 38vw, 80vw"
        className={`object-cover ${imagePosition} transition-transform duration-500 ease-out motion-reduce:transition-none ${
          muted ? "opacity-85 saturate-[0.8]" : "group-hover:scale-[1.04]"
        }`}
      />
      <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-surface from-20% via-surface/75 via-50% to-transparent" />
      {badge && <span className="absolute left-3 top-3">{badge}</span>}
      <span className="relative mt-auto flex flex-col p-4">
        <h3 className="text-fg">{title}</h3>
        {subtitle && <span className="mt-1 block text-meta font-semibold text-muted">{subtitle}</span>}
        {text && <span className="mt-2 line-clamp-2 block text-sm text-fg/85">{text}</span>}
      </span>
    </>
  );
  const box = "group relative flex aspect-[3/4] h-full flex-col overflow-hidden rounded-xl border bg-panel";
  if (!href) return <div className={`${box} border-line`}>{body}</div>;
  return (
    <Link
      href={href}
      className={`${box} border-line-strong transition-colors hover:border-fg/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft`}
    >
      {body}
    </Link>
  );
}
