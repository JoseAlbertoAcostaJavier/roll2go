"use client";

import { useEffect, useId, useState, type FocusEvent, type MouseEvent } from "react";
import { createPortal } from "react-dom";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import StatDialog from "@/app/components/characters/sheet/StatDialog";

export type FeatureInfo = { name: string; level: number; summary: string; description: string; translated: boolean };

const TIP_WIDTH = 288;
const TIP_GAP = 8;
// Alto que se reserva encima del nombre antes de preferir abrir el resumen por debajo
const TIP_ROOM = 120;

// Nombre de un rasgo en la tabla de clase: al pasar el ratón o con el foco, su resumen; al pulsarlo, su descripción completa.
// El resumen se pinta en <body> con posición fija, para que el desplazamiento de la tabla (que recorta lo que sobresale) no
// lo corte en las primeras filas
export default function FeatureLink({ feature }: { feature: FeatureInfo }) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [at, setAt] = useState<{ left: number; top: number; below: boolean } | null>(null);
  const tip = useId();
  const show = (e: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const below = r.top < TIP_ROOM;
    setAt({ left: Math.max(TIP_GAP, Math.min(r.left, window.innerWidth - TIP_WIDTH - TIP_GAP)), top: below ? r.bottom + TIP_GAP : r.top - TIP_GAP, below });
  };
  const hide = () => setAt(null);
  // Al desplazar la página o la tabla, el resumen fijo se quedaría atrás: se oculta
  useEffect(() => {
    if (!at) return;
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, [at]);
  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-describedby={feature.summary ? tip : undefined}
        onMouseEnter={show}
        onMouseLeave={hide}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => { hide(); setOpener(e.currentTarget); }}
        className="text-left font-semibold text-fg underline decoration-line-strong decoration-dotted underline-offset-4 transition-colors hover:text-brand-soft hover:decoration-brand-soft focus-visible:text-brand-soft"
      >
        {feature.name}
      </button>
      {/* Siempre en el DOM (lo nombra `aria-describedby`); visible solo con `at` */}
      {feature.summary && (
        <span id={tip} role="tooltip" className="sr-only">{feature.summary}</span>
      )}
      {feature.summary && at && createPortal(
        <span
          aria-hidden="true"
          style={{ left: at.left, top: at.top, width: TIP_WIDTH }}
          className={`pointer-events-none fixed z-50 animate-fade-in rounded-md border border-line-strong bg-overlay p-2.5 text-xs font-normal leading-relaxed text-fg shadow-overlay ${at.below ? "" : "-translate-y-full"}`}
        >
          {feature.summary}
        </span>,
        document.body,
      )}
      {opener && createPortal(
        <StatDialog title={feature.name} description="" onClose={() => setOpener(null)} opener={opener}>
          <p className="mb-4 text-sm font-semibold text-muted">
            Nivel {feature.level} {!feature.translated && <UntranslatedTag className="ml-2" />}
          </p>
          {feature.description ? <Bbcode source={feature.description} className="text-sm" /> : <p className="text-sm text-muted">Sin descripción.</p>}
        </StatDialog>,
        document.body,
      )}
    </span>
  );
}
