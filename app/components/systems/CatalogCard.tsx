import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";

// Tarjeta de especie o clase de la sección Sistemas: su imagen apaisada arriba, a todo el ancho y con sus colores, fundido con el
// panel solo por su borde inferior (el gesto del catálogo, DESIGN.md); debajo, cuatro niveles: nombre, descripción breve,
// rasgos en etiquetas y una flecha que se desplaza al pasar el ratón.
//
// Toda la tarjeta lleva al detalle: el título es un enlace cuya zona pulsable cubre la tarjeta. El foco enmarca la tarjeta
// entera.
//
// El libro solo se ve cuando la lista mezcla varios (al buscar): `BookGroups` lo indica con `data-multibook`.
export default function CatalogCard({ title, book, blurb, banner, icon, tags = [], href, basic = false }: {
  title: string;
  book: string;
  blurb: string | null;
  /** Imagen apaisada 2:1 (`bannerSrc`). */
  banner: string;
  icon?: ReactNode;
  /** Rasgos o datos clave, en etiquetas cortas (2 o 3). */
  tags?: string[];
  /** Página de detalle. */
  href: string;
  /** De las Reglas básicas (SRD 5.2.1): sello rojo de verificado junto al nombre. */
  basic?: boolean;
}) {
  return (
    <article className="group relative isolate flex h-full flex-col overflow-hidden rounded-xl border border-line bg-panel transition duration-300 ease-out hover:border-brand/45 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft motion-reduce:transition-none motion-reduce:">
      {/* Proporción fija 2:1 en todos los anchos. Se funde por abajo con una máscara (no con una capa encima, que al
          escalar la imagen en el hover dejaba ver una línea de la imagen bajo el degradado) */}
      <div aria-hidden="true" className="pointer-events-none relative aspect-[2/1] shrink-0 overflow-hidden [mask-image:linear-gradient(to_bottom,black_72%,transparent)]">
        <Image
          src={banner}
          alt=""
          fill
          sizes="(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw"
          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      </div>
      <div className="flex flex-1 flex-col px-5 pb-5 pt-2">
        <div className="flex items-center gap-3">
          {icon}
          <div className="min-w-0">
            <h3 className="flex items-center gap-1.5 font-heading text-[1.375rem] font-extrabold leading-tight text-fg">
              <Link href={href} className="after:absolute after:inset-0 after:z-10 after:content-[''] focus-visible:outline-none">
                {title}
              </Link>
              {basic && <BasicRulesBadge size={17} />}
            </h3>
            <p className="hidden text-xs italic text-muted group-data-[multibook=true]/catalog:block">{book}</p>
          </div>
        </div>
        <span aria-hidden="true" className="mb-3 mt-2 block h-px w-12 bg-brand transition-[width] duration-300 group-hover:w-20 motion-reduce:transition-none" />
        {blurb && <p className="line-clamp-3 text-pretty text-[0.8125rem] leading-relaxed text-muted">{blurb}</p>}
        {tags.length > 0 && (
          <ul className="mt-auto flex flex-wrap gap-1.5 pr-10 pt-4" aria-label="Rasgos">
            {tags.map((t) => (
              <li key={t} className="rounded-full border border-white/12 bg-surface/70 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-fg/90">
                {t}
              </li>
            ))}
          </ul>
        )}
      </div>
      <span
        aria-hidden="true"
        className="absolute bottom-4 right-4 grid size-8 place-items-center rounded-full border border-white/15 bg-surface/60 text-fg/80 transition duration-300 group-hover:translate-x-0.5 group-hover:border-brand/60 group-hover:bg-brand group-hover:text-white motion-reduce:transition-none"
      >
        <ArrowRight size={16} />
      </span>
    </article>
  );
}

