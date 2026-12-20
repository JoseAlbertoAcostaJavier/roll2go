"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import useDismiss from "@/app/components/ui/useDismiss";
import { helpParts, SHEET_HELP, type HelpTopic, type HelpTopicId } from "@/lib/rules/dnd2024/sheet/sheetHelp";

function Rich({ text }: { text: string }) {
  return (
    <>
      {helpParts(text).map((part, i) => (i % 2 ? <strong key={i} className="font-semibold text-brand-soft">{part}</strong> : part))}
    </>
  );
}

/* Título que abre la ayuda de su apartado, como los paneles de ayuda de la hoja de Roll20: un panel flotante con el
   título, una línea y el texto (términos clave resaltados), que se desplaza si es largo. Se cierra al pulsar fuera, con
   Escape o con el mismo título. Se abre hacia la derecha o hacia la izquierda según el lado de la pantalla en que esté.
   Va en un portal con posición fija: las filas de la ficha tienen su propio contexto de apilado (animación de entrada) y
   la fila siguiente lo taparía. Sigue al título al desplazar la página. */
export default function HelpTitle({ topic, as: Heading, headingClass = "", className = "", children }: {
  topic: HelpTopicId;
  /** Nivel del encabezado: el panel va junto a él, no dentro (un encabezado no admite bloques). */
  as: "h1" | "h2" | "h3";
  headingClass?: string;
  /** Clases del envoltorio (p. ej. `inline` junto al pronombre del personaje). */
  className?: string;
  children: ReactNode;
}) {
  const help: HelpTopic = SHEET_HELP[topic];
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number }>({ top: 0 });
  const box = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const id = useId();
  useDismiss(box, open, () => setOpen(false), panel);

  useEffect(() => {
    if (!open) return;
    const place = () => {
      const r = box.current?.getBoundingClientRect();
      if (!r) return;
      const right = r.left > window.innerWidth / 2;
      setPos(right ? { top: r.bottom + 8, right: Math.max(16, window.innerWidth - r.right) } : { top: r.bottom + 8, left: Math.max(16, r.left) });
    };
    place();
    panel.current?.focus({ preventScroll: true });
    window.addEventListener("scroll", place, { passive: true });
    window.addEventListener("resize", place);
    return () => {
      window.removeEventListener("scroll", place);
      window.removeEventListener("resize", place);
    };
  }, [open]);

  return (
    <div ref={box} className={`relative ${className}`}>
      <Heading className={headingClass}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={id}
        title={`¿Qué es? ${help.title}`}
        className="cursor-help rounded-sm text-left [letter-spacing:inherit] [text-transform:inherit] decoration-dotted underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft print:no-underline"
      >
        {children}
      </button>
      </Heading>
      {open && createPortal(
        <div
          ref={panel}
          id={id}
          role="dialog"
          aria-label={help.title}
          tabIndex={-1}
          style={pos}
          className="fixed z-50 flex max-h-[min(30rem,70vh)] w-[min(28rem,calc(100vw-2rem))] animate-pop flex-col rounded-lg border border-brand/60 bg-overlay text-left shadow-overlay outline-none print:hidden"
        >
          <p className="shrink-0 border-b border-line px-5 py-3 font-heading text-base font-semibold text-muted">{help.title}</p>
          <div className="space-y-3 overflow-y-auto px-5 py-4 font-body text-[0.9375rem] font-normal leading-relaxed text-fg">
            {help.blocks.map((b, i) =>
              "text" in b ? <p key={i}><Rich text={b.text} /></p>
              : "list" in b ? (
                <ul key={i} className="list-disc space-y-1.5 pl-5 marker:text-muted">
                  {b.list.map((item, j) => <li key={j}><Rich text={item} /></li>)}
                </ul>
              )
              : <hr key={i} className="border-line-strong" />,
            )}
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
