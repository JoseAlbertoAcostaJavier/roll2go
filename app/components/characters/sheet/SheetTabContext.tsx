"use client";

import { createContext, useContext, type ComponentProps, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { normalizeSheetTab, type SheetTabId } from "@/lib/rules/dnd2024/sheet/sheetTabs";

// Pestaña activa de la ficha, en el navegador. Todos los paneles llegan del servidor con sus datos, así que cambiar de
// pestaña no navega: `SheetTabs` cambia `?tab=` con `history.pushState` (Next lo sincroniza con `useSearchParams`) y cada
// panel se muestra u oculta al momento. Atrás y adelante del navegador siguen funcionando.
const AvailableTabs = createContext<SheetTabId[]>(["acciones"]);

export function SheetTabProvider({ tabs, children }: { tabs: SheetTabId[]; children: ReactNode }) {
  return <AvailableTabs.Provider value={tabs}>{children}</AvailableTabs.Provider>;
}

export function useActiveSheetTab(): SheetTabId {
  const available = useContext(AvailableTabs);
  return normalizeSheetTab(useSearchParams().get("tab"), available);
}

/** Panel de una pestaña: oculto en pantalla si no es la activa; al imprimir salen todos seguidos. */
export function SheetPanel({ tab, className = "", children, ...rest }: { tab: SheetTabId } & ComponentProps<"section">) {
  const active = useActiveSheetTab() === tab;
  return (
    // Al mostrarse, un fundido corto (fade-in, 200 ms): la animación CSS se repite cada vez que el panel deja de estar oculto
    <section {...rest} className={`${className} ${active ? "animate-fade-in" : "hidden print:block"}`}>
      {children}
    </section>
  );
}
