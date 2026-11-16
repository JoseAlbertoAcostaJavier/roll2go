"use client";

import { useEffect, useId, useRef, useState } from "react";

/* Texto largo plegado a una altura (la historia de la campaña se lee una vez; lo de cada semana va arriba). Si el
   contenido cabe, no se muestra el botón. */
export default function ReadMore({ children, collapsedHeight = 176 }: { children: React.ReactNode; collapsedHeight?: number }) {
  const uid = useId();
  const box = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(true);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setOverflows(el.scrollHeight > collapsedHeight + 24);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    // Las imágenes y vídeos pueden terminar de cargar después del primer render.
    el.addEventListener("load", measure, true);
    measure();
    return () => {
      observer.disconnect();
      el.removeEventListener("load", measure, true);
    };
  }, [collapsedHeight, children]);

  const folded = overflows && !open;
  return (
    <div>
      <div
        id={uid}
        ref={box}
        onFocusCapture={() => setOpen(true)}
        style={folded ? { maxHeight: collapsedHeight } : undefined}
        className={folded ? "overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]" : ""}
      >
        {children}
      </div>
      {overflows && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls={uid}
          className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg"
        >
          {open ? "Leer menos" : "Leer más"}
        </button>
      )}
    </div>
  );
}
