"use client";

import { Children, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/* Carrusel horizontal de una fila (DESIGN.md §7.13): CSS scroll-snap con imán suave, táctil, sin avance automático.
   Las flechas de la cabecera se apagan en los extremos (con `disabled`, también para el teclado) y un degradado avisa
   de lo que queda oculto a cada lado. Con el foco dentro de la fila, ← y → pasan a la tarjeta anterior o siguiente.
   `itemClass` fija cuántas tarjetas se ven (ancho de cada elemento); `label` nombra la región y las flechas.
   `controls="always"` deja las flechas a la vista aunque todo quepa (desactivadas). */
export default function Carousel({
  label,
  heading,
  action,
  itemClass = "w-[82%] sm:w-[43%] lg:w-[calc(25%-12px)]",
  controls = "auto",
  children,
}: {
  /** Qué contiene, en minúscula («noticias», «sistemas»): da nombre a la región y a las flechas. */
  label: string;
  /** Título de la sección (normalmente un h2). */
  heading: ReactNode;
  /** Enlace o acción junto a las flechas («Ver todas»). */
  action?: ReactNode;
  itemClass?: string;
  /** «auto»: flechas solo si hay algo oculto; «always»: siempre (apagadas si todo cabe). */
  controls?: "auto" | "always";
  children: ReactNode;
}) {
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

  const smooth = () => (window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

  // Una «página»: casi todo el ancho visible, para que la última tarjeta vista siga como referencia
  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: smooth() });
  };

  // ← / → con el foco en una tarjeta: el foco salta a la de al lado (y la fila se desplaza para mostrarla)
  function onKeyDown(e: React.KeyboardEvent<HTMLUListElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    const items = Array.from(track.current?.children ?? []);
    const current = items.findIndex((li) => li.contains(document.activeElement));
    if (current === -1) return;
    const next = items[current + (e.key === "ArrowRight" ? 1 : -1)];
    const target = next?.querySelector<HTMLElement>("a, button, [tabindex]");
    if (!target) return;
    e.preventDefault();
    target.focus({ preventScroll: true });
    target.closest("li")?.scrollIntoView({ behavior: smooth(), block: "nearest", inline: "nearest" });
  }

  const scrollable = !(edges.start && edges.end);

  const nav =
    "grid size-11 place-items-center rounded-md text-muted transition-colors hover:text-fg disabled:opacity-35 [&>span]:grid [&>span]:size-8 [&>span]:place-items-center [&>span]:rounded-md [&>span]:border [&>span]:border-line-strong hover:[&>span]:border-fg";
  const showControls = controls === "always" || scrollable;

  return (
    <div role="region" aria-roledescription="carrusel" aria-label={label[0].toUpperCase() + label.slice(1)}>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">{heading}</div>
        <div className="flex items-center gap-1">
          {action}
          {showControls && (
            <>
              <button type="button" onClick={() => go(-1)} disabled={edges.start} aria-label={`Ver ${label} anteriores`} className={nav}>
                <span><ChevronLeft size={18} aria-hidden="true" /></span>
              </button>
              <button type="button" onClick={() => go(1)} disabled={edges.end} aria-label={`Ver ${label} siguientes`} className={nav}>
                <span><ChevronRight size={18} aria-hidden="true" /></span>
              </button>
            </>
          )}
        </div>
      </div>
      <div className="relative">
        <ul
          ref={track}
          onKeyDown={onKeyDown}
          className="flex snap-x snap-proximity gap-4 overflow-x-auto scroll-px-px pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {Children.map(children, (child) => (
            <li className={`shrink-0 snap-start ${itemClass}`}>{child}</li>
          ))}
        </ul>
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 left-0 w-10 bg-linear-to-r from-surface to-transparent transition-opacity duration-200 ${edges.start ? "opacity-0" : "opacity-100"}`} />
        <div aria-hidden="true" className={`pointer-events-none absolute inset-y-0 right-0 w-10 bg-linear-to-l from-surface to-transparent transition-opacity duration-200 ${edges.end ? "opacity-0" : "opacity-100"}`} />
      </div>
    </div>
  );
}
