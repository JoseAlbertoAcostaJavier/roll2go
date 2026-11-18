"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { SHEET_TABS, type SheetTab } from "./sheetTabsList";
import { useActiveSheetTab } from "./SheetTabContext";
import { useViewNav } from "@/app/components/ui/viewParams";

// Pestañas de la ficha (patrón de pestañas de ARIA: `tablist`, `tab` y `tabpanel` en `SheetPanel`). Cambiar de pestaña no
// es ir a otra página: todos los paneles ya están cargados, así que solo cambia la pestaña en memoria (`useViewNav`).
// La dirección no cambia y Atrás sale de la ficha en vez de recorrer pestañas.
// Flechas, Inicio y Fin se mueven entre pestañas; Tab entra en el panel. Barra fija (`sticky`) al desplazarse; la barra
// superior de la web no es fija, así que `top-0` (en móvil, bajo la barra de mesa).
export default function SheetTabs({ tabs }: { tabs: SheetTab[] }) {
  const active = useActiveSheetTab();
  const view = useViewNav();
  const nav = useRef<HTMLDivElement>(null);
  const first = useRef(true);
  const shown = SHEET_TABS.filter((t) => tabs.includes(t.id));

  useEffect(() => {
    const bar = nav.current;
    if (!bar) return;
    // La pestaña activa queda a la vista dentro de la barra, que se desplaza en horizontal en móvil
    const tab = bar.querySelector<HTMLElement>("[aria-selected=true]");
    if (tab) bar.scrollLeft = Math.max(0, tab.offsetLeft - (bar.clientWidth - tab.offsetWidth) / 2);
    // Al cambiar de pestaña, si el inicio del panel quedó por encima de la pantalla, se vuelve a él
    const panel = bar.parentElement;
    if (!first.current && panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start" });
    first.current = false;
  }, [active]);

  function select(id: SheetTab) {
    if (id === active) return;
    // Los filtros y la búsqueda son de cada pestaña: al cambiar se empieza limpio
    view.go(id === "acciones" ? "" : `tab=${id}`);
  }

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
    const i = shown.findIndex((t) => t.id === active);
    const to =
      e.key === "ArrowRight" ? (i + 1) % shown.length
      : e.key === "ArrowLeft" ? (i - 1 + shown.length) % shown.length
      : e.key === "Home" ? 0
      : e.key === "End" ? shown.length - 1
      : -1;
    if (to < 0) return;
    e.preventDefault();
    select(shown[to].id);
    nav.current?.querySelector<HTMLElement>(`#tab-${shown[to].id}`)?.focus();
  }

  return (
    <div
      ref={nav}
      role="tablist"
      aria-label="Secciones de la ficha"
      className="sticky top-14 z-20 mb-3 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line bg-surface [scrollbar-width:none] md:top-0 print:hidden [&::-webkit-scrollbar]:hidden"
    >
      {shown.map(({ id, label }) => {
        const current = id === active;
        return (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={current}
            aria-controls={`panel-${id}`}
            tabIndex={current ? 0 : -1}
            onClick={() => select(id)}
            onKeyDown={onKeyDown}
            className={`-mb-px min-h-11 whitespace-nowrap border-b-[3px] px-3 py-2.5 font-heading text-sm font-bold uppercase transition-colors ${
              current ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
