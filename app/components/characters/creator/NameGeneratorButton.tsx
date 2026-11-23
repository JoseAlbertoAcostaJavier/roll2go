"use client";

import { useState } from "react";
import { Dices, LoaderCircle } from "lucide-react";
import type { Pronoun } from "@/lib/rules/dnd2024/creation/names";

/* Botón 🎲 junto al nombre: pide al servidor un nombre al azar para la especie (identificador) y los pronombres. */
export default function NameGeneratorButton({
  species, pronouns, onName,
}: {
  /** Identificador de la especie (`dwarf`…); vacío = tablas de Humano. */
  species: string;
  pronouns: Pronoun[];
  onName: (name: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ species, pronouns: pronouns.join(",") });
      const res = await fetch(`/api/rules/names?${qs.toString()}`);
      const data = await res.json().catch(() => null);
      if (!res.ok || typeof data?.name !== "string") throw new Error(data?.error);
      onName(data.name);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : "No se pudo generar un nombre.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* Con su explicación al pasar el ratón o al enfocarlo (no basta el `title`, que tarda y no sale con el teclado) */}
      <span className="group/name relative shrink-0">
        <button
          type="button"
          onClick={generate}
          disabled={loading}
          aria-label="Generar un nombre al azar"
          aria-describedby="name-generator-tip"
          className="group flex h-11.5 w-11.5 items-center justify-center rounded-md border border-line-strong bg-surface text-brand-soft transition-colors enabled:hover:border-brand enabled:hover:text-fg disabled:opacity-60"
        >
          {loading ? <LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> : <Dices size={18} aria-hidden="true" className="transition-transform duration-300 group-hover:rotate-45" />}
        </button>
        <span
          id="name-generator-tip"
          role="tooltip"
          className="pointer-events-none invisible absolute right-0 top-full z-20 mt-2 w-56 rounded-md border border-line bg-overlay px-3 py-2 text-xs text-muted opacity-0 shadow-overlay transition-opacity group-focus-within/name:visible group-focus-within/name:opacity-100 group-hover/name:visible group-hover/name:opacity-100"
        >
          <strong className="text-fg">Nombre al azar</strong> según la especie y los pronombres elegidos.
        </span>
      </span>
      {error && <p role="alert" className="mt-1 w-full text-xs text-danger">{error}</p>}
    </>
  );
}
