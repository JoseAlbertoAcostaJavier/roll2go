"use client";

import { matchesTextSearch } from "@/lib/rules/catalog/search";

import { useMemo, useState } from "react";
import { ChevronRight, SearchX } from "lucide-react";
import type { BackgroundRow } from "@/lib/rules/catalog/backgroundRows";
import { filterGroups, matchesFilters, type FilterState } from "@/lib/rules/dnd2024/optionFilters";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import BackgroundSuggestions from "@/app/components/systems/BackgroundSuggestions";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import OnlySpanish from "@/app/components/systems/OnlySpanish";
import OptionFilterBar from "@/app/components/characters/creator/OptionFilterBar";
import StatDialog from "@/app/components/characters/sheet/StatDialog";

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
// Columnas de escritorio: nombre y libro, dote, habilidades, características y la flecha
const cols = "md:grid md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_minmax(0,1.1fr)_1.25rem] md:items-center md:gap-4";
// Etiqueta neutra: el rojo de marca queda para las acciones (auditoría UI/UX 30-11, G-08)
const tag2024 = <span className="rounded border border-line-strong px-1.5 py-0.5 text-xs font-semibold leading-none text-muted" title="Pensado para las reglas de 2024">2024</span>;

/* Trasfondos de los libros del usuario con el buscador y los filtros del creador (libro, habilidades, características que
   mejora y dote de origen). Cada fila abre la ficha del trasfondo en un panel, como los objetos y las acciones de la ficha
   del personaje: datos, presentación y, en los antiguos, sus rasgos. */
export default function BackgroundBrowser({ rows }: { rows: BackgroundRow[] }) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<FilterState>({});
  const [open, setOpen] = useState<{ row: BackgroundRow; opener: HTMLElement } | null>(null);
  // «Solo en español»: oculta los trasfondos cuyo texto solo existe en inglés (G-06)
  const [onlyEs, setOnlyEs] = useState(false);
  const untranslated = rows.filter((r) => !r.translated).length;
  const groups = useMemo(() => filterGroups("background", rows.map((r) => r.facets)), [rows]);
  const q = fold(query.trim());
  const shown = rows.filter((r) => matchesTextSearch(q, r.name, r.nameEn) && matchesFilters(r.facets, filters) && (!onlyEs || r.translated));

  if (rows.length === 0) return <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">No hay trasfondos en tus libros.</p>;

  return (
    <div>
      <OptionFilterBar
        placeholder="Buscar trasfondo por nombre"
        query={query}
        onQuery={setQuery}
        groups={groups}
        filters={filters}
        onFilters={setFilters}
        shown={shown.length}
        total={rows.length}
      />
      {untranslated > 0 && <OnlySpanish checked={onlyEs} onChange={setOnlyEs} hidden={untranslated} />}

      {shown.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ningún trasfondo coincide.
          <button type="button" onClick={() => { setQuery(""); setFilters({}); setOnlyEs(false); }} className="font-semibold text-brand-soft hover:underline">
            Quitar búsqueda y filtros
          </button>
        </p>
      ) : (
        <div className="mt-4">
          <div aria-hidden="true" className={`hidden border-b border-line px-4 pb-2 text-xs font-semibold text-muted ${cols}`}>
            <span>Nombre</span>
            <span>Dote de origen</span>
            <span>Habilidades</span>
            <span>Características</span>
            <span />
          </div>
          <ul className="divide-y divide-line">
            {shown.map((r) => (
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
                  <Cell label="Dote de origen" value={r.feat} />
                  <Cell label="Habilidades" value={r.skills.join(", ")} />
                  <Cell label="Características" value={r.abilities.join(", ")} />
                  <ChevronRight size={18} aria-hidden="true" className="hidden shrink-0 text-muted transition-transform group-hover:translate-x-0.5 md:block" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open && <BackgroundDialog row={open.row} opener={open.opener} onClose={() => setOpen(null)} />}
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

/* Ficha del trasfondo, con la forma de la de un objeto: libro en cursiva, datos con la etiqueta en negrita, su
   presentación y, si los trae (los de antes de 2024), sus rasgos y tablas. */
function BackgroundDialog({ row: r, opener, onClose }: { row: BackgroundRow; opener: HTMLElement; onClose: () => void }) {
  const data = [
    { label: "Dote de origen", value: r.feat },
    { label: "Habilidades", value: r.skills.join(", ") },
    { label: "Características que mejora", value: r.abilities.join(", ") },
    { label: "Herramientas", value: r.tools.join(", ") },
  ].filter((d) => d.value);
  return (
    <StatDialog
      title={<span className="flex flex-wrap items-center gap-2"><span className="min-w-0 wrap-break-word">{r.name}</span>{r.is2024 && tag2024}{r.basic && <BasicRulesBadge />}</span>}
      description=""
      onClose={onClose}
      opener={opener}
      wide
    >
      <p className="mb-4 text-sm italic text-muted">
        Trasfondo · {r.book}
        {r.nameEn && <> · {r.nameEn}</>}
      </p>

      {r.lore && (
        <section aria-label="Descripción" className="mb-5">
          <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted">Descripción {!r.loreTranslated && <UntranslatedTag />}</p>
          <div className="text-sm leading-relaxed text-fg"><Bbcode source={r.lore} /></div>
        </section>
      )}

      {data.length > 0 && (
        <dl className="detail-rows border-t border-line pt-5">
          {data.map((d) => (
            <div key={d.label} className="flex flex-wrap gap-x-2">
              <dt className="font-bold">{d.label}:</dt>
              <dd className="min-w-0 wrap-break-word">{d.value}</dd>
            </div>
          ))}
          {r.equipment.length > 0 && (
            <div>
              <dt className="font-bold">Equipo inicial:</dt>
              <dd>
                <ul className="mt-0.5 space-y-0.5">{r.equipment.map((e) => <li key={e}>{e}</li>)}</ul>
              </dd>
            </div>
          )}
        </dl>
      )}

      {r.description && (
        <section aria-label="Rasgos y detalles" className="border-t border-line pt-4">
          <p className="mb-1.5 flex items-center gap-2 text-xs font-semibold text-muted">Rasgos y detalles {!r.translated && <UntranslatedTag />}</p>
          <div className="text-sm leading-relaxed text-fg"><Bbcode source={r.description} /></div>
        </section>
      )}

      {r.suggestions && (
        <section aria-label="Sugerencias" className="mt-5 border-t border-line pt-4">
          <p className="mb-1.5 text-xs font-semibold text-muted">Sugerencias</p>
          <BackgroundSuggestions suggestions={r.suggestions} />
        </section>
      )}
    </StatDialog>
  );
}
