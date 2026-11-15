import Image from "next/image";
import type { ReactNode } from "react";

// Tarjeta de especie o clase de la sección Sistemas: texto a la izquierda y el retrato a la derecha. Los retratos no son
// transparentes: una máscara los funde con el panel por la izquierda y por abajo, sin bordes visibles. Al pasar el ratón solo
// cambian el borde y el brillo del retrato (sin escalar, que dejaba ver sus bordes)
export default function CatalogCard({ title, book, blurb, portrait, icon, children, action }: {
  title: string;
  book: string;
  blurb: string | null;
  portrait: string;
  icon?: ReactNode;
  /** Datos de la tarjeta (rasgos, dado de golpe…). */
  children?: ReactNode;
  action: ReactNode;
}) {
  return (
    <article className="group relative isolate flex h-full min-h-64 overflow-hidden rounded-xl border border-line bg-panel shadow-sm transition-colors duration-300 hover:border-line-strong">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-3/5 opacity-75 transition-opacity duration-300 [mask-image:linear-gradient(to_right,transparent,black_45%),linear-gradient(to_top,transparent,black_35%)] [mask-composite:intersect] group-hover:opacity-100"
      >
        <Image src={portrait} alt="" fill sizes="(min-width: 768px) 16rem, 60vw" className="object-cover object-top" />
      </div>
      <div className="flex w-full flex-col p-5 pr-[30%]">
        <div className="flex items-center gap-3">
          {icon}
          <div className="min-w-0">
            <h3 className="font-heading text-xl font-extrabold text-white">{title}</h3>
            <p className="text-xs italic text-muted">{book}</p>
          </div>
        </div>
        <span aria-hidden="true" className="mb-3 mt-2 h-px w-3/4 bg-brand/70" />
        {blurb && <p className="text-sm leading-relaxed text-fg">{blurb}</p>}
        {children && <div className="mt-3 text-xs leading-relaxed text-muted">{children}</div>}
        <div className="mt-auto pt-4">{action}</div>
      </div>
    </article>
  );
}
