"use client";

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";

/*
 * Parámetros de vista (pestaña, filtros, búsqueda, ficha de conjuro abierta) con la forma de una query string
 * («tab=conjuros&spell=…»).
 *
 * Dentro de un `ViewParamsProvider` (la ficha de personaje) viven en memoria: la dirección del navegador se queda en
 * `/characters/{id}`, sin `?`, y cambiar de pestaña o de filtro no navega ni crea entradas de historial. El proveedor
 * arranca con lo que trajera la dirección al entrar (un enlace antiguo con `?tab=`, el `?saved=` al volver de editar) y
 * después la limpia.
 *
 * Fuera de un proveedor (subir de nivel, catálogo de Sistemas) se usa la dirección como siempre, para que los mismos
 * componentes (la ficha de conjuro) funcionen en los dos sitios.
 */

type Store = { get: () => string; set: (search: string) => void; subscribe: (listener: () => void) => () => void };

const ViewStore = createContext<Store | null>(null);
const noSubscribe = () => () => {};

function createStore(initial: string): Store {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set: (search) => {
      if (search === value) return;
      value = search;
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** `initial`: los parámetros con los que se cargó la página, sin `?` (los lee el servidor de la dirección). */
export function ViewParamsProvider({ initial, children }: { initial: string; children: ReactNode }) {
  const [store] = useState(() => createStore(initial));
  useEffect(() => {
    // La vista ya está en memoria: la dirección se queda limpia
    if (window.location.search) window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
  }, []);
  return <ViewStore.Provider value={store}>{children}</ViewStore.Provider>;
}

/** Parámetros actuales de la vista (en memoria dentro de la ficha; si no, los de la dirección). */
export function useViewParams(): URLSearchParams {
  const store = useContext(ViewStore);
  const url = useSearchParams();
  const search = useSyncExternalStore(store?.subscribe ?? noSubscribe, () => store?.get() ?? "", () => store?.get() ?? "");
  return useMemo(() => new URLSearchParams(store ? search : url.toString()), [store, search, url]);
}

/**
 * Leer y cambiar la vista desde un manejador de eventos. `search` va sin `?`. En la dirección, `push` deja una entrada
 * de historial (abrir la ficha de un conjuro: Atrás la cierra) y `replace` no; en memoria no hay historial.
 */
export function useViewNav() {
  const store = useContext(ViewStore);
  return useMemo(
    () => ({
      search: () => (store ? store.get() : window.location.search.replace(/^\?/, "")),
      go: (search: string, mode: "push" | "replace" = "replace") => {
        const s = search.replace(/^\?/, "");
        if (store) return store.set(s);
        const url = s ? `?${s}` : window.location.pathname;
        if (mode === "push") window.history.pushState(null, "", url);
        else window.history.replaceState(null, "", url);
      },
    }),
    [store],
  );
}
