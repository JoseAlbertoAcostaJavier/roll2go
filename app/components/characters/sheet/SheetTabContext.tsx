"use client";

import { createContext, useContext, useMemo, type ComponentProps, type ReactNode } from "react";
import { normalizeSheetTab, type SheetTabId } from "@/lib/rules/dnd2024/sheet/sheetTabs";
import { useViewNav, useViewParams } from "@/app/components/ui/viewParams";

// Estado de la vista de la ficha (pestaña, filtros, sección, búsqueda). Todos los paneles llegan del servidor con sus
// datos, así que nada de esto navega: vive en memoria (`ViewParamsProvider`, en `SheetLayout`) y cada parte se muestra u
// oculta al momento. La dirección se queda en `/characters/{id}`, sin `?`, y Atrás sale de la ficha.
const AvailableTabs = createContext<SheetTabId[]>(["acciones"]);

export function SheetTabProvider({ tabs, children }: { tabs: SheetTabId[]; children: ReactNode }) {
  return <AvailableTabs.Provider value={tabs}>{children}</AvailableTabs.Provider>;
}

export function useActiveSheetTab(): SheetTabId {
  const available = useContext(AvailableTabs);
  return normalizeSheetTab(useViewParams().get("tab"), available);
}

/** Valor actual de un parámetro de la vista (`seccion`, `filtro`, `q`…), o `fallback` si falta o no es uno de `known`. */
export function useSheetParam(name: string, known?: readonly string[], fallback = "todo"): string {
  const raw = useViewParams().get(name);
  if (raw === null) return fallback;
  return known && !known.includes(raw) ? fallback : raw;
}

/** Parámetros actuales de la vista como objeto (para las funciones que reciben una `query`). */
export function useSheetQuery(): Record<string, string | string[]> {
  const params = useViewParams();
  return useMemo(() => {
    const out: Record<string, string | string[]> = {};
    params.forEach((v, k) => {
      const prev = out[k];
      out[k] = prev === undefined ? v : [...(Array.isArray(prev) ? prev : [prev]), v];
    });
    return out;
  }, [params]);
}

/**
 * Cambia parámetros de la vista. `null` quita el parámetro. También cierra la ficha de conjuro abierta y quita el aviso
 * de guardado.
 */
export function useSetSheetParams() {
  const nav = useViewNav();
  return (patch: Record<string, string | null>) => {
    const params = new URLSearchParams(nav.search());
    for (const [k, v] of Object.entries(patch)) {
      if (v === null) params.delete(k);
      else params.set(k, v);
    }
    params.delete("spell");
    params.delete("saved");
    nav.go(params.toString());
  };
}

/** Si un bloque se ve con el valor actual de `param`: `values` son los valores con los que se muestra. */
export function useShownFor(showFor?: { param: string; values: readonly string[]; known?: readonly string[] }): boolean {
  const current = useSheetParam(showFor?.param ?? "", showFor?.known);
  return !showFor || showFor.values.includes(current);
}

/** Bloque que se oculta en pantalla según un filtro de la vista; al imprimir sale siempre. */
export function ShownFor({ param, values, known, className = "", children, ...rest }: {
  param: string; values: readonly string[]; known?: readonly string[];
} & ComponentProps<"section">) {
  const shown = useShownFor({ param, values, known });
  return <section {...rest} className={`${className} ${shown ? "" : "hidden print:block"}`}>{children}</section>;
}

/** Panel de una pestaña: oculto en pantalla si no es la activa; al imprimir salen todos seguidos. */
export function SheetPanel({ tab, className = "", children, ...rest }: { tab: SheetTabId } & ComponentProps<"section">) {
  const active = useActiveSheetTab() === tab;
  return (
    // Al mostrarse, un fundido corto (fade-in, 200 ms): la animación CSS se repite cada vez que el panel deja de estar oculto
    <section
      {...rest}
      id={`panel-${tab}`}
      role="tabpanel"
      aria-labelledby={`tab-${tab}`}
      className={`${className} ${active ? "animate-fade-in" : "hidden print:block"}`}
    >
      {children}
    </section>
  );
}
