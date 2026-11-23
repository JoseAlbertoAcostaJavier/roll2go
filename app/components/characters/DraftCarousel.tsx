"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

const nav =
  "grid size-8 place-items-center rounded-lg border border-line text-muted transition-colors hover:border-line-strong hover:bg-surface hover:text-fg disabled:pointer-events-none disabled:opacity-30";

/* Borradores en una sola fila que se desplaza (con imán: cada tarjeta encaja al borde): 4 a la vista en escritorio, unas
   2,2 en tablet y una y un trozo de la siguiente en móvil, para que se note que hay más. Las flechas se apagan en los
   extremos y un degradado en cada lado avisa de que quedan tarjetas ocultas hacia allí. */
export default function DraftCarousel({ title, children }: { title: ReactNode; children: ReactNode }) {
  const track = useRef<HTMLUListElement>(null);
  const [edges, setEdges] = useState({ start: true, end: true });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    // 2 px de margen: el redondeo del desplazamiento no deja nunca el extremo exacto
    setEdges({ start: el.scrollLeft <= 2, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 2 });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [measure]);

  // Una «página»: casi todo el ancho visible, para que la última tarjeta vista siga como referencia
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: "smooth" });
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-4">
        {title}
        {!(edges.start && edges.end) && (
          <div className="flex gap-2">
            <button type="button" onClick={() => go(-1)} disabled={edges.start} aria-label="Borradores anteriores" className={nav}>
              <ChevronLeft size={18} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => go(1)} disabled={edges.end} aria-label="Borradores siguientes" className={nav}>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <div className="relative">
        <ul
          ref={track}
          className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {Children.map(children, (child) => (
            <li className="w-[82%] shrink-0 snap-start sm:w-[43%] lg:w-[calc(25%-12px)]">{child}</li>
          ))}
        </ul>
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r from-surface to-transparent transition-opacity duration-200 ${edges.start ? "opacity-0" : "opacity-100"}`} />
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-surface to-transparent transition-opacity duration-200 ${edges.end ? "opacity-0" : "opacity-100"}`} />
      </div>
    </div>
  );
}
