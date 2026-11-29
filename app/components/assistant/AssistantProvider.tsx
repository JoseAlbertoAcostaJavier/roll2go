"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { AssistantScope } from "@/lib/shared/assistant";

/* Contexto del Asistente de Rol por página.

   `AssistantProvider` vive en el layout principal, por encima de las páginas y del panel (`ChatAssistant`). Cada página
   con contexto monta un `AssistantContextScope` (personaje con su etapa, o campaña) y lo retira al desmontarse; sin
   ninguno, el asistente está en modo general. No se deduce de la dirección: la página lo declara. Y nada de esto
   autoriza: el servidor vuelve a comprobar los ids en cada pregunta. */

type Registry = {
  set(token: symbol, scope: AssistantScope): void;
  clear(token: symbol): void;
};

const ScopeContext = createContext<AssistantScope | null>(null);
const RegistryContext = createContext<Registry | null>(null);

export function AssistantProvider({ children }: { children: ReactNode }) {
  // El último en registrarse manda; al desmontarse solo se retira si sigue siendo el suyo
  const [entry, setEntry] = useState<{ token: symbol; scope: AssistantScope } | null>(null);
  const registry = useMemo<Registry>(
    () => ({
      set: (token, scope) => setEntry({ token, scope }),
      clear: (token) => setEntry((e) => (e?.token === token ? null : e)),
    }),
    [],
  );
  return (
    <RegistryContext.Provider value={registry}>
      <ScopeContext.Provider value={entry?.scope ?? null}>{children}</ScopeContext.Provider>
    </RegistryContext.Provider>
  );
}

/** Contexto activo (null = modo general). */
export function useAssistantScope(): AssistantScope | null {
  return useContext(ScopeContext);
}

/** Registra el contexto de la página mientras esté montada. Al cambiar (otro paso del creador) se actualiza. */
export function AssistantContextScope({ scope }: { scope: AssistantScope }) {
  const registry = useContext(RegistryContext);
  // El objeto cambia en cada render: se compara por contenido
  const json = JSON.stringify(scope);
  useEffect(() => {
    if (!registry) return;
    const token = Symbol("assistant-scope");
    registry.set(token, JSON.parse(json) as AssistantScope);
    return () => registry.clear(token);
  }, [registry, json]);
  return null;
}
