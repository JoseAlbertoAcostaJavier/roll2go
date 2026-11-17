"use client";

import { useRef, useState, type ReactNode } from "react";
import { ChevronDown, Funnel, Search, X } from "lucide-react";
import { toggleFilter, type FilterGroup, type FilterState } from "@/lib/rules/dnd2024/optionFilters";
import useDismiss from "../../ui/useDismiss";

/* Buscador con panel de filtros del creador (especie, clase y trasfondo): dentro de un grupo basta un valor marcado y entre
   grupos se cumplen todos. Los filtros activos salen como chips que se quitan al pulsarlos. Sin `onQuery` (el trasfondo, que
   ya busca en su desplegable) solo queda el botón de filtros; con `field`, el botón va en la misma fila que ese campo y el
   panel se abre dentro de la página (empuja lo de debajo en vez de taparlo, como la navegación entre pasos). */
export default function OptionFilterBar({ placeholder, query, onQuery, groups, filters, onFilters, shown, total, field }: {
  placeholder: string;
  query?: string;
  onQuery?: (q: string) => void;
  groups: FilterGroup[];
  filters: FilterState;
  onFilters: (f: FilterState) => void;
  shown: number;
  total: number;
  /** Campo junto al que va el botón de filtros (el desplegable del trasfondo). */
  field?: ReactNode;
}) {
  const [panel, setPanel] = useState(false);
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, panel, () => setPanel(false));
  const active = groups.flatMap((g) => g.options.filter((o) => filters[g.id]?.includes(o.id)).map((o) => ({ group: g.id, ...o })));

  return (
    <div ref={box} className={field ? "relative" : "relative mb-3"}>
      <div className={onQuery ? "flex items-center gap-2 rounded-md border border-line-strong bg-surface pl-3 pr-1.5 transition-colors focus-within:border-brand" : field ? "flex items-end gap-2" : "flex items-center gap-2"}>
        {field && <div className="min-w-0 flex-1">{field}</div>}
        {onQuery && <>
        <Search size={16} aria-hidden="true" className="shrink-0 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          // Dentro del formulario del creador: Intro no debe enviarlo
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
          placeholder={placeholder}
          aria-label={placeholder}
          className="min-w-0 flex-1 bg-transparent py-2 text-sm text-fg placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:appearance-none"
        />
        </>}
        {groups.length > 0 && (
          <button
            type="button"
            aria-expanded={panel}
            aria-label={`${onQuery ? "Filtros" : placeholder}${active.length ? ` (${active.length} activos)` : ""}`}
            title={onQuery ? "Filtros" : undefined}
            onClick={() => setPanel((p) => !p)}
            className={`relative flex shrink-0 items-center justify-center gap-1.5 rounded-md transition-colors hover:bg-line ${onQuery ? "my-1 size-8" : field ? "h-11.5 border border-line-strong px-3 text-sm font-semibold" : "my-1 border border-line-strong px-3 py-1.5 text-sm font-semibold"} ${active.length || panel ? "text-brand-soft" : "text-fg"}`}
          >
            <Funnel size={16} aria-hidden="true" className={active.length ? "fill-current" : ""} />
            {!onQuery && placeholder}
            {active.length > 0 && (
              <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-brand text-xs font-bold text-white">{active.length}</span>
            )}
          </button>
        )}
      </div>

      {panel && (
        <div className={`${field ? "relative ml-auto" : `absolute top-full z-30 ${onQuery ? "right-0" : "left-0"}`} mt-1 max-h-[26rem] w-full max-w-xs animate-pop overflow-y-auto rounded-xl border border-brand/60 bg-panel p-3 shadow-[0_10px_40px_rgba(0,0,0,0.5)]`}>
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onFilters({})}
              disabled={active.length === 0}
              className="flex-1 rounded-md border border-brand/60 py-1.5 text-sm font-semibold text-fg transition-colors enabled:hover:bg-brand/15 disabled:border-line disabled:text-muted"
            >
              Limpiar filtros
            </button>
            <button type="button" aria-label="Cerrar filtros" onClick={() => setPanel(false)} className="rounded-md p-1.5 text-muted transition-colors hover:text-fg">
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <ul className="space-y-1.5">
            {groups.map((g) => {
              const open = openGroup === g.id;
              const count = filters[g.id]?.length ?? 0;
              return (
                <li key={g.id} className="rounded-md bg-surface">
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenGroup(open ? null : g.id)}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-semibold text-fg"
                  >
                    <span className="min-w-0">{g.label}{count > 0 && <span className="ml-1.5 text-brand-soft">({count})</span>}</span>
                    <ChevronDown size={16} aria-hidden="true" className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
                  </button>
                  {open && (
                    <div className="space-y-0.5 px-3 pb-2">
                      {g.options.map((o) => (
                        <label key={o.id} className="flex cursor-pointer items-center gap-2 rounded-md py-1 text-sm text-fg">
                          <input
                            type="checkbox"
                            checked={!!filters[g.id]?.includes(o.id)}
                            onChange={() => onFilters(toggleFilter(filters, g.id, o.id))}
                            className="size-4 shrink-0 accent-brand"
                          />
                          <span className="min-w-0">{o.label}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {active.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {active.map((a) => (
            <li key={`${a.group}:${a.id}`}>
              <button
                type="button"
                aria-label={`Quitar filtro ${a.label}`}
                onClick={() => onFilters(toggleFilter(filters, a.group, a.id))}
                className="flex items-center gap-1 rounded-full border border-line-strong bg-surface py-0.5 pl-2.5 pr-1.5 text-xs font-semibold text-fg transition-colors hover:border-brand"
              >
                {a.label} <X size={12} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {/* Junto a un campo, el recuento solo si hay filtros (si no, son todos) */}
      {(!field || active.length > 0) && <p aria-live="polite" className="mt-2 text-xs text-muted">{shown} de {total}</p>}
    </div>
  );
}
