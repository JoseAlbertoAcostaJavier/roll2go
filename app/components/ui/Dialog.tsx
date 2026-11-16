"use client";

import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

/**
 * Ventana modal común: foco dentro al abrir (el elemento con `data-autofocus` o el primer botón), atrapado con Tab,
 * Escape cierra y el foco vuelve a `opener`. Se pinta en <body>: dentro de un ancestro animado (con transform)
 * `fixed` quedaría encerrado en él.
 */
export default function Dialog({ title, icon, onClose, opener, children, size = "lg" }: {
  title: string;
  icon?: React.ReactNode;
  onClose: () => void;
  /** Botón que abrió la ventana; recibe el foco al cerrar. */
  opener: HTMLElement | null;
  children: React.ReactNode;
  size?: "md" | "lg";
}) {
  const uid = useId();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const first =
      box.current?.querySelector<HTMLElement>("[data-autofocus]") ?? box.current?.querySelector<HTMLElement>("button:not(:disabled)");
    (first ?? box.current)?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "Tab" && box.current) {
      const items = [...box.current.querySelectorAll<HTMLElement>(FOCUSABLE)];
      // Sin nada enfocable (p. ej. todo desactivado mientras se envía), el foco no sale de la ventana
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const [first, last] = [items[0], items[items.length - 1]];
      if (document.activeElement === box.current) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4 backdrop-blur-sm print:hidden"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`max-h-full w-full ${size === "md" ? "max-w-md" : "max-w-lg"} animate-pop overflow-y-auto rounded-xl border border-line bg-panel p-5 shadow-[0_12px_40px_rgba(0,0,0,0.6)] outline-none sm:p-6`}
      >
        <div className="mb-4 flex items-center gap-3">
          {icon}
          <h3 id={`${uid}-title`} className="min-w-0 flex-1 break-words font-heading text-xl font-bold">{title}</h3>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

/** Icono de aviso para las ventanas que confirman algo destructivo. */
export function WarningIcon({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/15 text-brand-soft">{children}</span>
  );
}

export const dialogSecondary =
  "min-h-10 rounded-md border border-line-strong px-4 py-2 text-sm font-semibold text-fg transition-colors enabled:hover:border-fg disabled:opacity-50";
/** Botón que confirma algo destructivo: rojo sangre seca (≈9:1 con el blanco), distinto del rojo de la acción principal.
 *  No se usa `danger` de fondo: con texto blanco no llega a 4,5:1. */
export const dialogDanger =
  "flex min-h-10 items-center gap-2 rounded-md border border-brand-soft/40 bg-brand-dark px-4 py-2 text-sm font-bold text-white transition-colors enabled:hover:bg-brand-dark/80 disabled:opacity-50";
