"use client";

import { useState } from "react";
import { Search, SearchX } from "lucide-react";
import type { StatusRow } from "@/lib/rules/catalog/statusRows";
import type { EffectTone } from "@/lib/rules/dnd2024/catalog/statusEffects";
import { matchesTextSearch } from "@/lib/rules/catalog/search";
import { iconSrc } from "@/lib/utils/icons";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import OnlySpanish from "@/app/components/systems/OnlySpanish";
import StatDialog from "@/app/components/characters/sheet/StatDialog";
import Bbcode from "@/app/components/ui/Bbcode";
import { Dist } from "@/app/components/ui/DistanceUnit";
import MaskIcon from "@/app/components/ui/MaskIcon";
import NativeSelect from "@/app/components/ui/NativeSelect";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import { field } from "@/app/components/ui/formStyles";

const TONES: Record<EffectTone, { label: string; className: string }> = {
  neutral: { label: "Neutral", className: "text-muted" },
  advantage: { label: "Ventaja", className: "text-success" },
  disadvantage: { label: "Desventaja", className: "text-danger" },
};

// Los estados van con su silueta; los rasgos, con el emblema de la clase, y los conjuros, con el de su escuela
function Icon({ icon }: { icon: StatusRow["icon"] }) {
  const src = iconSrc(icon.kind, icon.id);
  return (
    <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-strong bg-surface text-fg">
      {icon.kind === "condition" ? <MaskIcon src={src} size={26} /> : src && (
        // eslint-disable-next-line @next/next/no-img-element -- SVG pequeño, como en RoundIcon
        <img src={src} alt="" loading="lazy" className="size-full object-cover" />
      )}
    </span>
  );
}

/* Estados y efectos de Sistemas, como la lista de Nivel20: buscador, filtro por efecto (ventaja, desventaja o neutral) y
   filas con el resumen a la vista. Cada fila abre el texto completo. */
export default function StatusBrowser({ rows }: { rows: StatusRow[] }) {
  const [query, setQuery] = useState("");
  const [tone, setTone] = useState<EffectTone | "">("");
  const [onlyEs, setOnlyEs] = useState(false);
  const [open, setOpen] = useState<{ row: StatusRow; opener: HTMLElement } | null>(null);
  const untranslated = rows.filter((r) => !r.translated).length;
  const shown = rows.filter((r) => matchesTextSearch(query, r.name, ...r.aliases) && (!tone || r.tone === tone) && (!onlyEs || r.translated));

  if (rows.length === 0) return <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">No hay estados en tus libros.</p>;

  return (
    <div>
      <div role="search" aria-label="Buscar estado" className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 sm:flex-[2]">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" aria-label="Nombre" placeholder="Buscar por nombre" className={`${field} pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <NativeSelect aria-label="Efecto" className="sm:flex-1" filled={!!tone} value={tone} onChange={(e) => setTone(e.target.value as EffectTone | "")}>
          <option value="">Todos los efectos</option>
          {Object.entries(TONES).map(([id, t]) => <option key={id} value={id}>{t.label}</option>)}
        </NativeSelect>
      </div>
      <div className="mb-3 mt-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p aria-live="polite" className="text-xs text-muted">{shown.length} de {rows.length} estados</p>
        {untranslated > 0 && <OnlySpanish checked={onlyEs} onChange={setOnlyEs} hidden={untranslated} />}
      </div>

      {shown.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ningún estado coincide.
          <button type="button" onClick={() => { setQuery(""); setTone(""); setOnlyEs(false); }} className="font-semibold text-brand-soft hover:underline">
            Quitar búsqueda y filtros
          </button>
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {shown.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={(e) => setOpen({ row: r, opener: e.currentTarget })}
                className="group block w-full px-4 py-3 text-left transition-colors hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-soft"
              >
                <span className="flex items-start gap-3">
                  <Icon icon={r.icon} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-semibold text-fg group-hover:underline">
                      {r.name} {!r.translated && <UntranslatedTag />}
                    </span>
                    <span className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                      {r.basic && <BasicRulesBadge size={13} />} {r.type} · {r.basic ? "Reglas básicas" : r.book}
                    </span>
                  </span>
                  <span className={`shrink-0 text-sm ${TONES[r.tone].className}`}>{TONES[r.tone].label}</span>
                </span>
                <span className="mt-2 block text-sm leading-relaxed text-fg/85"><Dist>{r.summary}</Dist></span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {open && <StatusDialog row={open.row} opener={open.opener} onClose={() => setOpen(null)} />}
    </div>
  );
}

/* Regla completa del estado o efecto. */
function StatusDialog({ row: r, opener, onClose }: { row: StatusRow; opener: HTMLElement; onClose: () => void }) {
  return (
    <StatDialog title={<span className="flex items-center gap-3"><Icon icon={r.icon} /> {r.name}</span>} description="" onClose={onClose} opener={opener} wide>
      <p className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className={`font-semibold ${TONES[r.tone].className}`}>{TONES[r.tone].label}</span>
        <span className="italic text-muted">{[r.type, r.book, ...r.aliases].join(" · ")}</span>
        {!r.translated && <UntranslatedTag />}
      </p>
      <Bbcode source={r.description} className="text-sm leading-relaxed" />
    </StatDialog>
  );
}
