"use client";

import { useId, useState } from "react";
import { Search, X } from "lucide-react";
import { CORE_BOOK_KEY } from "@/lib/rules/catalog/pickBooks";
import type { BookOption } from "@/lib/rules/catalog/types";

// Orden y nombre de los grupos: lo oficial primero, lo propio al final
const GROUPS: { license: BookOption["license"]; title: string }[] = [
  { license: "official", title: "Oficiales" },
  { license: "srd", title: "Contenido libre (SRD)" },
  { license: "own", title: "Tus libros" },
];

// Sin tildes ni mayúsculas: «tasha» encuentra «Tasha», «guia» encuentra «Guía»
const norm = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/* Selección de libros permitidos: búsqueda, grupos por procedencia y una lista de altura limitada con su propio
   desplazamiento, para que decenas de libros no alarguen el formulario. Las reglas básicas van siempre incluidas. */
export default function BookPicker({
  books, selected, onChange,
}: {
  books: BookOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const uid = useId();
  const core = books.find((b) => b.key === CORE_BOOK_KEY);
  const optional = books.filter((b) => b.key !== CORE_BOOK_KEY);
  const q = norm(query.trim());
  const shown = q ? optional.filter((b) => norm(b.name).includes(q)) : optional;
  const shownIds = shown.map((b) => b.id);
  const allShownSelected = shownIds.length > 0 && shownIds.every((id) => selected.includes(id));

  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((b) => b !== id) : [...selected, id]);
  // «Seleccionar todos» actúa sobre lo que se ve: con una búsqueda escrita, solo sobre los resultados
  function toggleShown() {
    onChange(
      allShownSelected
        ? selected.filter((id) => !shownIds.includes(id))
        : [...selected, ...shownIds.filter((id) => !selected.includes(id))],
    );
  }

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">Libros permitidos</legend>

      {core && (
        <p className="mb-3 text-sm">
          <span className="font-semibold">{core.name}</span>{" "}
          <span className="text-muted">· reglas básicas, siempre incluidas</span>
        </p>
      )}

      {optional.length > 0 && (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-3">
            <div className="relative min-w-48 flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
              <label htmlFor={`${uid}-q`} className="sr-only">Buscar libro</label>
              <input
                id={`${uid}-q`}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.preventDefault(); // no envía el formulario de la campaña
                }}
                placeholder="Buscar libro…"
                className="w-full rounded-md border border-line-strong bg-surface-inset py-2 pl-9 pr-9 text-sm text-fg placeholder:text-muted focus:border-brand focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Borrar búsqueda"
                  className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded text-muted hover:text-fg"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              )}
            </div>
            <span className="text-sm text-muted" aria-live="polite">
              {selected.length === 0 ? "Ninguno más" : `${selected.length} seleccionado${selected.length === 1 ? "" : "s"}`}
            </span>
            {shownIds.length > 0 && (
              <button type="button" onClick={toggleShown} className="min-h-9 text-sm font-semibold text-brand-soft hover:underline">
                {allShownSelected
                  ? q ? "Quitar los resultados" : "Quitar todos"
                  : q ? "Seleccionar los resultados" : "Seleccionar todos"}
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto rounded-md border border-line bg-surface-inset px-3 py-2">
            {shown.length === 0 ? (
              <p className="py-3 text-sm text-muted">Ningún libro coincide con «{query.trim()}».</p>
            ) : (
              GROUPS.map(({ license, title }) => {
                const group = shown.filter((b) => b.license === license);
                if (group.length === 0) return null;
                return (
                  <div key={license} role="group" aria-labelledby={`${uid}-${license}`} className="py-1">
                    <p id={`${uid}-${license}`} className="sticky top-0 -mx-3 bg-surface-inset px-3 py-1 text-xs font-semibold uppercase tracking-wide text-muted">
                      {title}
                    </p>
                    {group.map((b) => (
                      <label key={b.id} className="flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selected.includes(b.id)}
                          onChange={() => toggle(b.id)}
                          className="h-4 w-4 shrink-0 accent-brand"
                        />
                        <span className="min-w-0">{b.name}</span>
                      </label>
                    ))}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </fieldset>
  );
}
