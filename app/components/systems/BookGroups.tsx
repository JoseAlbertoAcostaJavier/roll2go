"use client";

import { useState, type ReactNode } from "react";
import { BookOpen, ChevronDown } from "lucide-react";
import { matchesFilters, type Facets, type FilterGroup, type FilterState } from "@/lib/rules/dnd2024/optionFilters";
import OptionFilterBar from "@/app/components/characters/creator/OptionFilterBar";

/** `facets`: las del creador (`speciesFacets`, `classFacets`), para los filtros. */
export type GroupItem = { key: string; search: string; node: ReactNode; facets?: Facets };
export type CatalogGroup = { bookId: string; bookName: string; items: GroupItem[] };

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Grupos por libro, plegables (abierto el primero), con el buscador y los filtros del creador (`filterGroups` de
// optionFilters); al buscar o filtrar se abren los grupos con resultados y se ocultan los vacíos. Si los resultados mezclan
// libros, las tarjetas muestran el suyo (`data-multibook`).
export default function BookGroups({ groups, searchLabel, empty, noun, filterGroups = [] }: {
  groups: CatalogGroup[];
  searchLabel: string;
  empty: string;
  /** Singular y plural de lo que se lista («especie», «especies»), para los contadores. */
  noun: [string, string];
  /** Los grupos de filtros del creador, con los valores de cada entrada en `GroupItem.facets`. */
  filterGroups?: FilterGroup[];
}) {
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<FilterState>({});
  const needle = norm(q.trim());
  const filtering = needle !== "" || Object.keys(filters).length > 0;
  const shown = groups
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => (!needle || norm(`${i.search} ${g.bookName}`).includes(needle)) && matchesFilters(i.facets ?? {}, filters)),
    }))
    .filter((g) => g.items.length > 0);
  const all = groups.reduce((n, g) => n + g.items.length, 0);
  const total = shown.reduce((n, g) => n + g.items.length, 0);
  const count = (n: number) => `${n} ${n === 1 ? noun[0] : noun[1]}`;

  return (
    <div className="group/catalog" data-multibook={filtering && shown.length > 1}>
      <div className="mb-10 max-w-2xl">
        <OptionFilterBar
          placeholder={searchLabel}
          query={q}
          onQuery={setQ}
          groups={filterGroups}
          filters={filters}
          onFilters={setFilters}
          shown={total}
          total={all}
        />
      </div>
      {shown.length === 0 && (
        <p className="rounded-xl border border-dashed border-line p-10 text-center text-muted">{filtering ? "Nada coincide con esa búsqueda o esos filtros." : empty}</p>
      )}
      <div className="space-y-10">
        {shown.map((g, i) => (
          <details key={`${g.bookId}-${filtering ? "q" : "all"}`} open={filtering ? true : i === 0} className="group/book">
            <summary className="mb-5 flex cursor-pointer list-none items-center gap-3 rounded-md text-fg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-soft [&::-webkit-details-marker]:hidden">
              <BookOpen size={20} className="shrink-0 text-brand-soft" aria-hidden="true" />
              {/* h2: entre el h1 de la página y el h3 de cada tarjeta */}
              <h2 className="font-heading text-xl font-bold">{g.bookName}</h2>
              <span className="shrink-0 border-l border-line pl-3 text-sm text-muted">{count(g.items.length)}</span>
              <span aria-hidden="true" className="h-px min-w-6 flex-1 bg-line" />
              <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform duration-200 group-open/book:rotate-180" />
            </summary>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              {g.items.map((it) => <div key={it.key}>{it.node}</div>)}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
