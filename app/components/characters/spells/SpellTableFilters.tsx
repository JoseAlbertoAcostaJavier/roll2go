"use client";

import { useEffect, useId, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { ChevronDown, Search, SlidersHorizontal } from "lucide-react";
import { spellTableHref, type SpellTableFilter, type Tri } from "@/lib/rules/dnd2024/spells/spellTableFilter";
import { field } from "@/app/components/ui/formStyles";

type Query = Record<string, string | string[] | undefined>;

const chip = (on: boolean) =>
  `shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
    on ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
  }`;

const KINDS: { id: SpellTableFilter["kind"]; label: string }[] = [
  { id: "all", label: "Todo" }, { id: "cantrips", label: "Trucos" }, { id: "spells", label: "Conjuros" },
];
const TRI_OPTIONS: { id: Tri; label: string }[] = [
  { id: "any", label: "cualquiera" }, { id: "yes", label: "sí" }, { id: "no", label: "no" },
];

// Búsqueda, chips y selectores de la tabla de conjuros (spec de la tabla de conjuros §3.1): todo vive en la URL
// (`?q=&tipo=&nivel=&conc=&ritual=`), así que se puede compartir. La búsqueda espera 300 ms antes de cambiarla; los
// chips son enlaces. En móvil se apilan y los chips se desplazan en horizontal.
// Concentración, ritual y lo que añada la pestaña (p. ej. «Solo preparados») van plegados tras «Filtros», con un contador
// de los que están activos: en la mesa, la lista de conjuros empieza antes.
export default function SpellTableFilters({ base, query, filter, levels, extra, extraActive = 0 }: {
  base: string;
  query: Query;
  filter: SpellTableFilter;
  /** Niveles (1–9) que tienen conjuros. */
  levels: number[];
  /** Más filtros dentro del panel plegable. */
  extra?: ReactNode;
  /** Cuántos de los filtros de `extra` están activos (para el contador). */
  extraActive?: number;
}) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreId = useId();
  const active = (filter.concentration !== "any" ? 1 : 0) + (filter.ritual !== "any" ? 1 : 0) + extraActive;
  const [q, setQ] = useState(filter.q);
  // Último valor ya enviado a la URL y último que llegó de ella: si llega otro (p. ej. «Quitar filtros»), se adopta;
  // si es el propio, no se pisa lo que se siga escribiendo
  const [sent, setSent] = useState(filter.q);
  const [seen, setSeen] = useState(filter.q);
  if (seen !== filter.q) {
    setSeen(filter.q);
    if (filter.q !== sent) {
      setQ(filter.q);
      setSent(filter.q);
    }
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // Los enlaces y selectores llevan también lo tecleado y anulan la espera pendiente, para que ni uno ni otro deshagan
  // el cambio del otro
  const withQ = (patch: Partial<SpellTableFilter>): Partial<SpellTableFilter> => ({ q, ...patch });
  const href = (patch: Partial<SpellTableFilter>) => `${base}${spellTableHref(query, withQ(patch))}`;
  const flush = () => {
    clearTimeout(timer.current);
    setSent(q.trim());
  };
  // El filtrado es del navegador: se cambia la dirección sin ir al servidor (`replaceState`, que Next sincroniza con
  // `useSearchParams`), así que la tabla responde al momento
  const go = (patch: Partial<SpellTableFilter>) => {
    flush();
    window.history.replaceState(null, "", href(patch));
  };
  const goLink = (e: MouseEvent<HTMLAnchorElement>, patch: Partial<SpellTableFilter>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    go(patch);
  };

  function onSearch(value: string) {
    setQ(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setSent(value.trim());
      window.history.replaceState(null, "", `${base}${spellTableHref(query, { q: value })}`);
    }, 300);
  }

  const toggleLevel = (n: number) =>
    filter.levels.includes(n) ? filter.levels.filter((l) => l !== n) : [...filter.levels, n];

  return (
    <div className="mb-4 space-y-3 print:hidden">
      <div className="relative">
        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={q}
          onChange={(e) => onSearch(e.target.value)}
          aria-label="Buscar conjuros"
          placeholder="Buscar conjuro, daño o estado"
          className={`${field} pl-9`}
        />
      </div>

      <div className="flex items-start gap-2">
        <div className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 pb-1">
          <nav aria-label="Filtrar por tipo" className="flex gap-2">
            {KINDS.map((k) => (
              <Link
                key={k.id}
                href={href({ kind: k.id })}
                scroll={false}
                onClick={(e) => goLink(e, { kind: k.id })}
                aria-current={k.id === filter.kind ? "page" : undefined}
                className={chip(k.id === filter.kind)}
              >
                {k.label}
              </Link>
            ))}
          </nav>
          {levels.length > 0 && (
            <nav aria-label="Filtrar por nivel" className="flex gap-2 border-l border-line pl-2">
              {levels.map((n) => {
                const on = filter.levels.includes(n);
                return (
                  <Link
                    key={n}
                    href={href({ levels: toggleLevel(n) })}
                    scroll={false}
                    onClick={(e) => goLink(e, { levels: toggleLevel(n) })}
                    aria-current={on ? "page" : undefined}
                    aria-label={`Nivel ${n}`}
                    title={`Nivel ${n}`}
                    className={chip(on)}
                  >
                    {n}
                  </Link>
                );
              })}
            </nav>
          )}
        </div>

        <button
          type="button"
          aria-expanded={moreOpen}
          aria-controls={moreId}
          onClick={() => setMoreOpen((o) => !o)}
          className={`${chip(active > 0)} flex items-center gap-1.5`}
        >
          <SlidersHorizontal size={14} aria-hidden="true" />
          Filtros
          {active > 0 && <span className="text-brand-soft">{active}</span>}
          <ChevronDown size={14} aria-hidden="true" className={`transition-transform ${moreOpen ? "rotate-180" : ""}`} />
        </button>
      </div>

      <div id={moreId} hidden={!moreOpen} className="animate-fade-in rounded-md border border-line bg-surface p-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 text-sm">
          {([["concentration", "Concentración"], ["ritual", "Ritual"]] as const).map(([key, label]) => (
            <label key={key} className="flex items-center gap-2">
              <span className="text-muted">{label}:</span>
              <select
                value={filter[key]}
                onChange={(e) => go({ [key]: e.target.value as Tri })}
                className="rounded-md border border-line-strong bg-surface px-2 py-1 text-sm text-fg focus:border-brand focus:outline-none"
              >
                {TRI_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          ))}
          {extra}
        </div>
      </div>
    </div>
  );
}
