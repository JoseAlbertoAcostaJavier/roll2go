"use client";

import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import type { HelpTopicId } from "@/lib/rules/dnd2024/sheet/sheetHelp";
import HelpTitle from "./SheetHelp";
import { boxTitle, panelTitle } from "./statUi";

// Plegado de cada caja, compartido por todas las fichas: se recuerda por título en este navegador
const storageKey = (title: string) => `roll2go:ficha-plegado:${title}`;
const readStored = (title: string): boolean | null => {
  try {
    const v = localStorage.getItem(storageKey(title));
    return v === null ? null : v === "1";
  } catch {
    return null;
  }
};
const subscribe = (onChange: () => void) => {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
};

// Título y contenido de una caja de la ficha. Por debajo de `md` (donde la ficha pasa a una columna) el título es un
// botón con `aria-expanded` y el contenido va plegado; desde `md`, y al imprimir, el título es un encabezado y el
// contenido se ve siempre. El servidor pinta la caja plegada; en el navegador se abre si el jugador la dejó abierta la
// última vez o si `openWhen` lo pide (p. ej. Estados con algún estado activo).
export default function MobileCollapse({ title, help, openWhen = false, children }: {
  title: string;
  /** Ayuda que abre el título (desde md): qué significa este apartado. */
  help?: HelpTopicId;
  /** Abre la caja aunque el jugador la plegara (hay algo que conviene ver en la mesa). */
  openWhen?: boolean;
  children: ReactNode;
}) {
  const stored = useSyncExternalStore(subscribe, () => readStored(title), () => null);
  // Lo que el jugador pulse en esta visita manda sobre lo guardado y sobre `openWhen`
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? (openWhen || stored === true);
  const id = useId();
  const toggle = () => {
    const next = !open;
    setToggled(next);
    try {
      localStorage.setItem(storageKey(title), next ? "1" : "0");
    } catch {
      // Sin almacenamiento (modo privado): el plegado solo dura esta visita
    }
  };
  return (
    <>
      {help ? (
        <HelpTitle as="h3" topic={help} headingClass={panelTitle} className="mb-3 hidden md:block print:block">{title}</HelpTitle>
      ) : (
        <h3 className={`${boxTitle} mb-3 hidden md:block print:block`}>{title}</h3>
      )}
      <h3 className={`${panelTitle} md:hidden print:hidden ${open ? "mb-3" : ""}`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={toggle}
          className="flex min-h-11 w-full items-center justify-between gap-2 py-1 text-left focus-visible:outline-2 focus-visible:outline-brand-soft"
        >
          {title}
          <ChevronDown size={18} aria-hidden="true" className={`shrink-0 transition-transform ${open ? "rotate-180 text-brand-soft" : "text-muted"}`} />
        </button>
      </h3>
      <div id={id} className={`${open ? "" : "hidden"} md:block print:block`}>{children}</div>
    </>
  );
}
