"use client";

import { useMemo, useState } from "react";
import { ChevronRight, SearchX } from "lucide-react";
import { sortFeatRows, type FeatRow, type FeatSort } from "@/lib/rules/catalog/featRows";
import { FEAT_CATEGORY_NAMES, filterGroups, matchesFilters, type FilterState } from "@/lib/rules/dnd2024/optionFilters";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import OnlySpanish from "@/app/components/systems/OnlySpanish";
import OptionFilterBar from "@/app/components/characters/creator/OptionFilterBar";
import StatDialog from "@/app/components/characters/sheet/StatDialog";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// Columnas de escritorio: nombre y libro, categoría, requisito, nivel y la flecha
const cols = "md:grid md:grid-cols-[minmax(0,1.5fr)_minmax(0,0.9fr)_minmax(0,1.6fr)_4rem_1.25rem] md:items-center md:gap-4";
// Etiqueta neutra: el rojo de marca queda para las acciones (auditoría UI/UX 30-11, G-08)
const tag2024 = <span className="rounded border border-line-strong px-1.5 py-0.5 text-xs font-semibold leading-none text-muted" title="Pensado para las reglas de 2024">2024</span>;
const SORTS: { id: FeatSort; label: string }[] = [{ id: "name", label: "Nombre" }, { id: "level", label: "Nivel" }];
const levelText = (r: FeatRow) => (r.level ? `${r.level}+` : null);

/* Dotes de los libros del usuario con el buscador y el filtro del creador (libro y categoría) y orden por nombre o por nivel
   mínimo. Cada fila abre la dote en un panel, como los trasfondos. */
export default function FeatBrowser({ rows }: { rows: FeatRow[] }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>({});
  const [sort, setSort] = useState<FeatSort>("name");
  // «Solo en español»: oculta las dotes cuyo texto solo existe en inglés (G-06)
  const [onlyEs, setOnlyEs] = useState(false);
  const untranslated = rows.filter((r) => !r.translated).length;
  const [open, setOpen] = useState<{ row: FeatRow; opener: HTMLElement } | null>(null);
  const groups = useMemo(() => filterGroups("feat", rows.map((r) => r.facets)), [rows]);
  const sorted = useMemo(() => sortFeatRows(rows, sort), [rows, sort]);
  const q = fold(query.trim());
  const shown = sorted.filter((r) => (!q || fold(r.name).includes(q) || fold(r.nameEn).includes(q)) && matchesFilters(r.facets, filters) && (!onlyEs || r.translated));

  // Grupos por categoría, en el orden de los filtros; dentro, el orden elegido
  const narrowed = !!q || onlyEs || Object.values(filters).some((v) => Array.isArray(v) ? v.length > 0 : !!v);
  const order = Object.keys(FEAT_CATEGORY_NAMES);
  const categoryGroups = [...shown.reduce((m, r) => m.set(r.category, [...(m.get(r.category) ?? []), r]), new Map<string, FeatRow[]>())]
    .sort(([a], [b]) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99));

  if (rows.length === 0) return <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">No hay dotes en tus libros.</p>;

  return (
    <div>
      <OptionFilterBar
        placeholder="Buscar dote por nombre"
        query={query}
        onQuery={setQuery}
        groups={groups}
        filters={filters}
        onFilters={setFilters}
        shown={shown.length}
        total={rows.length}
      />

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
      {/* Orden: control segmentado, aparte de la barra de filtros */}
      <div role="group" aria-label="Ordenar por" className="flex items-center gap-2 text-xs font-semibold text-muted">
        <span aria-hidden="true">Ordenar por</span>
        <span className="inline-flex rounded-md border border-line-strong bg-surface p-0.5">
          {SORTS.map((s) => (
            <button
              key={s.id}
              type="button"
              aria-pressed={sort === s.id}
              onClick={() => setSort(s.id)}
              className={`rounded px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-soft ${sort === s.id ? "bg-brand/10 text-fg ring-1 ring-brand" : "text-muted hover:bg-line hover:text-fg"}`}
            >
              {s.label}
            </button>
          ))}
        </span>
      </div>
      {untranslated > 0 && <OnlySpanish checked={onlyEs} onChange={setOnlyEs} hidden={untranslated} />}
      </div>

      {shown.length === 0 ? (
        <p className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ninguna dote coincide.
          <button type="button" onClick={() => { setQuery(""); setFilters({}); setOnlyEs(false); }} className="font-semibold text-brand-soft hover:underline">
            Quitar búsqueda y filtros
          </button>
        </p>
      ) : (
        <div className="mt-4">
          <div aria-hidden="true" className={`hidden border-b border-line px-4 pb-2 text-xs font-semibold text-muted ${cols}`}>
            <span>Nombre</span>
            <span>Categoría</span>
            <span>Requisito</span>
            <span>Nivel</span>
            <span />
          </div>
          {/* Por categoría y plegadas: eran 280 filas seguidas (unos 19.000 px). Al buscar o filtrar se abren todas
              (auditoría UI/UX 30-11, COMP-02) */}
          {categoryGroups.map(([category, list]) => (
            <details key={`${category}:${narrowed}`} open={narrowed || list.length <= 12} className="group/cat border-b border-line">
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 px-4 py-2 font-heading text-base font-bold text-fg hover:bg-surface/60 [&::-webkit-details-marker]:hidden">
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open/cat:rotate-90 motion-reduce:transition-none" />
                {FEAT_CATEGORY_NAMES[category] ?? category}
                <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-bold text-muted ring-1 ring-line">{list.length}</span>
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {list.map((r) => (
                  <li key={r.key}>
                    <button
                      type="button"
                      onClick={(e) => setOpen({ row: r, opener: e.currentTarget })}
                      aria-haspopup="dialog"
                      className={`group flex w-full flex-col gap-1.5 rounded-md px-4 py-3 text-left transition-colors hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-soft ${cols}`}
                    >
                      <span className="flex min-w-0 items-start justify-between gap-3 md:block">
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            <span className="font-heading font-bold text-fg group-hover:underline">{r.name}</span>
                        {r.basic && <BasicRulesBadge />}
                            {r.is2024 && tag2024}
                            {!r.translated && <UntranslatedTag />}
                          </span>
                          <span className="block truncate text-xs text-muted">{r.book}</span>
                        </span>
                        <ChevronRight size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-muted md:hidden" />
                      </span>
                      <Cell label="Categoría" value={FEAT_CATEGORY_NAMES[r.category]} />
                      <Cell label="Requisito" value={r.requirement} />
                      <Cell label="Nivel" value={levelText(r)} />
                      <ChevronRight size={18} aria-hidden="true" className="hidden shrink-0 text-muted transition-transform group-hover:translate-x-0.5 md:block" />
                    </button>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}

      {open && <FeatDialog row={open.row} opener={open.opener} onClose={() => setOpen(null)} />}
    </div>
  );
}

// Celda: en móvil lleva su etiqueta delante, en escritorio la da la cabecera
function Cell({ label, value }: { label: string; value: string | null }) {
  return (
    <span className="min-w-0 text-sm text-fg">
      <span className="text-xs font-semibold text-muted md:sr-only">{label}: </span>
      {value || <span className="text-muted">—</span>}
    </span>
  );
}

/* Ficha de la dote, con la forma de la de un trasfondo: libro en cursiva, datos con la etiqueta en negrita y su texto. */
function FeatDialog({ row: r, opener, onClose }: { row: FeatRow; opener: HTMLElement; onClose: () => void }) {
  const data = [
    { label: "Categoría", value: FEAT_CATEGORY_NAMES[r.category] },
    { label: "Requisito", value: r.requirement || "Ninguno" },
    { label: "Nivel", value: levelText(r) ?? "Cualquiera" },
  ];
  return (
    <StatDialog
      title={<span className="flex flex-wrap items-center gap-2"><span className="min-w-0 wrap-break-word">{r.name}</span>{r.is2024 && tag2024}{r.basic && <BasicRulesBadge />}</span>}
      description=""
      onClose={onClose}
      opener={opener}
      wide
    >
      <p className="mb-4 text-sm italic text-muted">
        Dote · {r.book}
        {r.nameEn && <> · {r.nameEn}</>}
      </p>

      <dl className="mb-4 space-y-1.5 text-sm">
        {data.map((d) => (
          <div key={d.label} className="flex flex-wrap gap-x-2">
            <dt className="font-bold">{d.label}:</dt>
            <dd className="min-w-0 wrap-break-word">{d.value}</dd>
          </div>
        ))}
      </dl>

      {r.description && (
        <section aria-label="Descripción" className="border-t border-line pt-4">
          <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted">Descripción {!r.translated && <UntranslatedTag />}</p>
          <div className="text-sm leading-relaxed text-fg"><Bbcode source={r.description} /></div>
        </section>
      )}
    </StatDialog>
  );
}
