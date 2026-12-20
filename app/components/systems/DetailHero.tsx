import type { ReactNode } from "react";
import Image from "next/image";
import { CompendiumCrumbs, type Crumb } from "@/app/components/systems/CatalogHeader";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";

/* Cabecera de las páginas de detalle del compendio (clase, subclase, especie): migas comunes y, debajo, el icono, el
   nombre y, si la entrada es de las Reglas básicas, su sello. Sin banner: la versión apaisada recortaba una franja de la
   ilustración y se veía borrosa; el retrato vertical completo va en la columna derecha, como en Nivel20. */
export default function DetailHero({ icon, title, titleId, trail, eyebrow, basic = false }: {
  icon: ReactNode;
  title: string;
  titleId: string;
  trail: Crumb[];
  /** Línea pequeña sobre el título (p. ej. «Subclase de Mago»). */
  eyebrow?: string;
  /** Entrada de las Reglas básicas (SRD 5.2.1). */
  basic?: boolean;
}) {
  return (
    <>
      <CompendiumCrumbs trail={trail} />
      <header className="mb-4 flex items-center gap-3">
        <span className="shrink-0">{icon}</span>
        <div className="min-w-0">
          {eyebrow && <p className="text-sm font-semibold text-muted">{eyebrow}</p>}
          <h1 id={titleId} className="font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere">{title}</h1>
          {basic && <BasicRulesBadge label size={15} />}
        </div>
      </header>
    </>
  );
}

/* Retrato vertical completo de la columna derecha de un detalle: sin recortar la ilustración (proporción 5:7, la de los
   retratos) y fijo al desplazar en escritorio, para que no deje un hueco bajo el texto. */
export function DetailPortrait({ children, compact = false }: { children: ReactNode; compact?: boolean }) {
  // `compact`: para detalles con poco texto al lado (clases y subclases), más bajo (4:5) para no dejar hueco
  return (
    <div className={`relative mx-auto w-full overflow-hidden rounded-lg border border-line lg:sticky lg:top-6 ${compact ? "aspect-[4/5] max-w-xs" : "aspect-[5/7] max-w-sm"}`}>
      {children}
    </div>
  );
}

/* Miniatura cuadrada sin borde, con las esquinas apenas redondeadas (como en Nivel20): el icono de la cabecera de los
   detalles y de las filas de subclases. Con `emblem` (clases que lo tienen) muestra el emblema cuadrado de color; sin él, el
   retrato encuadrado en la cabeza. */
export function DetailThumb({ src, emblem, size = 52 }: { src: string; emblem?: string | null; size?: number }) {
  return (
    <span aria-hidden="true" className="relative block shrink-0 overflow-hidden rounded-md bg-surface" style={{ width: size, height: size }}>
      {emblem ? (
        // eslint-disable-next-line @next/next/no-img-element -- SVG pequeño, sin optimizar
        <img src={emblem} alt="" className="size-full scale-[1.04] object-cover" />
      ) : (
        <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover object-[50%_8%]" />
      )}
    </span>
  );
}
