"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import { Check, SearchX } from "lucide-react";
import type { EntryOption } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { portraitSrc } from "@/lib/utils/icons";
import { classFacets, classSummary, filterGroups, isEdition2024, matchesFilters, matchesSearch, speciesFacets, type FilterState } from "@/lib/rules/dnd2024/optionFilters";
import OptionFilterBar from "./OptionFilterBar";

const sameRef = (a: Ref | null, b: Ref) => !!a && a.book === b.book && a.key === b.key;

/* Elección de clase o especie en tarjetas con su retrato (botones de opción nativos: flechas del teclado y lector de
   pantalla incluidos), con buscador y filtros. El `id` va en la opción que recibe el foco, para los enlaces de «Falta por
   completar». */
export default function OptionCards({ id, label, kind, options, lineages, value, onChange }: {
  id: string;
  label: string;
  kind: "class" | "species";
  options: EntryOption[];
  /** Legados por "libro:clave" de la especie: su magia y sus resistencias cuentan para los filtros. */
  lineages?: Record<string, EntryOption[]>;
  value: Ref | null;
  onChange: (ref: Ref) => void;
}) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>({});

  const rows = useMemo(() => options.map((option) => ({
    option,
    facets: kind === "species" ? speciesFacets(option, lineages?.[`${option.ref.book}:${option.ref.key}`]) : classFacets(option),
  })), [options, lineages, kind]);
  const groups = useMemo(() => filterGroups(kind, rows.map((r) => r.facets)), [kind, rows]);
  const visible = rows.filter((r) => matchesSearch(r.option, query) && matchesFilters(r.facets, filters)).map((r) => r.option);

  const clear = () => {
    setQuery("");
    setFilters({});
  };
  const focusIndex = Math.max(visible.findIndex((o) => sameRef(value, o.ref)), 0);
  // El libro solo aporta si hay opciones de más de uno
  const showBooks = new Set(options.map((o) => o.bookName)).size > 1;

  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      {options.length === 0 ? <p className="text-sm text-muted">No hay opciones disponibles con los libros elegidos.</p> : (
        <OptionFilterBar
          placeholder={kind === "species" ? "Buscar especie" : "Buscar clase"}
          query={query}
          onQuery={setQuery}
          groups={groups}
          filters={filters}
          onFilters={setFilters}
          shown={visible.length}
          total={options.length}
        />
      )}

      {options.length > 0 && visible.length === 0 && (
        <p className="flex flex-wrap items-center gap-2 py-3 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ninguna coincide.
          <button type="button" onClick={clear} className="font-semibold text-brand-soft hover:underline">Quitar búsqueda y filtros</button>
        </p>
      )}
      {/* Sin scroll propio (uno dentro de otro): con muchos libros, el buscador y los filtros acortan la lista */}
      {/* Hasta 4 por fila: con 5 los nombres y el resumen de la clase no caben junto al panel lateral */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {visible.map((o, i) => {
          const selected = sameRef(value, o.ref);
          const name = o.nameEs ?? o.name;
          // Lo que distingue a una clase de un vistazo: su dado de golpe y su característica principal
          const summary = kind === "class" ? classSummary(o) : "";
          return (
            <label
              key={`${o.ref.book}:${o.ref.key}`}
              title={o.bookName || undefined}
              className={`group relative block aspect-[4/5] cursor-pointer overflow-hidden rounded-xl border-2 bg-surface transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
                selected ? "border-brand ring-3 ring-brand/25" :"border-line hover:border-line-strong"
              }`}
            >
              <input
                id={i === focusIndex ? id : undefined}
                type="radio"
                name={id}
                checked={selected}
                onChange={() => onChange(o.ref)}
                className="sr-only"
              />
              <Image
                src={portraitSrc(kind, bareName(o.ref.key))}
                alt=""
                fill
                sizes="(min-width: 1280px) 220px, (min-width: 768px) 25vw, (min-width: 640px) 33vw, 50vw"
                className="object-cover object-top transition-transform duration-300 group-hover:scale-105"
              />
              {/* Pensada para las reglas de 2024 (también las de libros posteriores, como World of Warcraft) */}
              {isEdition2024(o.ref.key) && (
                <span title="Pensada para las reglas de 2024" className="absolute left-2 top-2 rounded-md border border-line-strong bg-surface/85 px-1.5 py-0.5 text-xs font-semibold leading-none text-fg shadow-sm">2024</span>
              )}
              {selected && (
                <span className="absolute right-2 top-2 flex size-7 animate-pop items-center justify-center rounded-full bg-brand text-white shadow-sm">
                  <Check size={16} strokeWidth={3} aria-hidden="true" />
                </span>
              )}
              {/* Nombre entero (hasta dos líneas) y, si hay varios libros, el libro debajo */}
              <span className="absolute inset-x-0 bottom-0 flex flex-col items-center justify-end bg-linear-to-t from-black/90 via-black/70 to-transparent px-2 pb-2.5 pt-8 text-center">
                <span className="line-clamp-2 font-heading text-base font-bold leading-tight text-fg">{name}</span>
                {summary && <span className="mt-0.5 line-clamp-1 text-xs font-semibold leading-tight text-fg/85">{summary}</span>}
                {showBooks && o.bookName && <span className="mt-0.5 line-clamp-2 text-xs leading-tight text-fg/75">{o.bookName}</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
