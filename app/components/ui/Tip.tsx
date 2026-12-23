"use client";

import { useEffect, useState, type MouseEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

const WIDTH = 256;
const GAP = 8;
// Alto que se reserva encima del icono antes de preferir abrir la explicación por debajo
const ROOM = 100;

/* Explica un icono al pasar el ratón (o al tocarlo en el móvil). `title` y `text` son también su nombre accesible.
   Se pinta en <body> con posición fija para que no lo corte su lista, y el icono va por encima (`z-20`) del enlace que
   suele cubrir toda la tarjeta o la fila. */
export default function Tip({ title, text, className = "", children }: { title: string; text: string; className?: string; children: ReactNode }) {
  const [at, setAt] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const show = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const below = r.top < ROOM;
    const left = Math.max(GAP, Math.min(r.left + r.width / 2 - WIDTH / 2, document.documentElement.clientWidth - WIDTH - GAP));
    setAt({ left, top: below ? r.bottom + GAP : r.top - GAP, below });
  };
  useEffect(() => {
    if (!at) return;
    const hide = () => setAt(null);
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [at]);
  return (
    <span role="img" aria-label={`${title}: ${text}`} onMouseEnter={show} onMouseLeave={() => setAt(null)} className={`relative z-20 inline-flex shrink-0 ${className}`}>
      {children}
      {at && createPortal(
        <span
          aria-hidden="true"
          style={{ left: at.left, top: at.top, width: WIDTH }}
          className={`pointer-events-none fixed z-50 animate-fade-in rounded-md border border-line-strong bg-overlay px-3 py-2 text-xs font-normal leading-relaxed text-muted shadow-overlay ${at.below ? "" : "-translate-y-full"}`}
        >
          <strong className="block text-fg">{title}</strong> {text}
        </span>,
        document.body,
      )}
    </span>
  );
}
