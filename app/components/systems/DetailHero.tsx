import Image from "next/image";
import type { ReactNode } from "react";
import { CompendiumCrumbs, type Crumb } from "@/app/components/systems/CatalogHeader";

/* Cabecera ilustrada de las páginas de detalle del compendio (clase, subclase, especie): migas comunes y una banda con
   la ilustración apaisada (la misma que su tarjeta del catálogo), fundida hacia abajo y a la izquierda, con el icono y
   el nombre encima. Sustituye al retrato suelto en la columna derecha, que dejaba un hueco grande bajo el texto
   (auditoría UI/UX 30-11, COMP-09). */
export default function DetailHero({ banner, icon, title, titleId, trail, eyebrow }: {
  banner: string;
  icon: ReactNode;
  title: string;
  titleId: string;
  trail: Crumb[];
  /** Línea pequeña sobre el título (p. ej. «Subclase de Mago»). */
  eyebrow?: string;
}) {
  return (
    <>
      <CompendiumCrumbs trail={trail} />
      <header className="relative isolate mb-4 flex min-h-48 items-end overflow-hidden rounded-xl border border-line bg-panel sm:min-h-60">
        <Image src={banner} alt="" fill priority sizes="(min-width: 1280px) 80rem, 100vw" className="-z-20 object-cover object-[70%_25%]" />
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-10 bg-[linear-gradient(to_top,var(--color-panel)_0%,rgb(29_35_38/0.55)_45%,transparent_80%),linear-gradient(to_right,rgb(29_35_38/0.85),transparent_65%)]"
        />
        <div className="flex items-center gap-3 p-5 sm:p-6 [text-shadow:0_1px_10px_rgb(0_0_0/0.6)]">
          <span className="shrink-0 [text-shadow:none]">{icon}</span>
          <div className="min-w-0">
            {eyebrow && <p className="text-sm font-semibold text-fg/85">{eyebrow}</p>}
            <h1 id={titleId} className="font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere sm:text-4xl">{title}</h1>
          </div>
        </div>
      </header>
    </>
  );
}
