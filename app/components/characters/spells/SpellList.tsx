"use client";

import { useId, useState, type ReactNode } from "react";
import { BookOpen, Check, ChevronDown, Clock, Crosshair, Hourglass, Lock, Shapes, type LucideIcon } from "lucide-react";
import type { SpellOption } from "@/lib/rules/catalog/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { spellLevelLabel, spellSchoolName } from "@/lib/rules/dnd2024/spells/spellTextClient";
import type { Ref } from "@/lib/rules/types";
import RoundIcon from "@/app/components/ui/RoundIcon";

export type SpellRowItem = {
  ref: Ref;
  /** Nombre guardado, por si el conjuro no está en el catálogo. */
  name: string;
  spell: SpellOption | null;
  /** Origen de un conjuro siempre preparado («Dominio de la vida», «Dote: Iniciado en la magia»). */
  origin?: string;
  /**
   * Casilla de preparar (o, al elegir conjuros, de aprender); sin ella la fila no la muestra. `reason`: por qué está
   * desactivada; `label`: su nombre accesible (por defecto, «Preparar …»).
   */
  check?: { checked: boolean; disabled: boolean; reason?: string; label?: string; onChange: () => void };
  /** Atenuada (nivel demasiado alto para la clase). */
  dimmed?: boolean;
  /** Botón u otra acción al final de la fila. */
  action?: ReactNode;
};

/** Abre la ficha de un conjuro; `from`: el elemento pulsado, que recupera el foco al cerrarla. */
export type SpellOpener = (ref: Ref, from: HTMLElement) => void;

/** Enlace propio de la ficha de un conjuro. */
export const spellHref = (ref: Ref) => `?tab=conjuros&spell=${encodeURIComponent(refKey(ref))}`;

/** La dirección actual con `?spell=` (conserva la pestaña y los filtros). */
export function spellHrefFrom(search: string, ref: Ref) {
  const params = new URLSearchParams(search);
  params.set("spell", refKey(ref));
  return `?${params.toString()}`;
}

function Meta({ label, value, icon: Icon }: { label: string; value: string; icon: LucideIcon }) {
  if (!value) return null;
  return (
    <span className="flex min-w-0 items-center gap-1" title={label}>
      <Icon size={12} aria-hidden="true" className="shrink-0" />
      <span className="sr-only">{label}: </span>
      {value}
    </span>
  );
}

// Fila de un conjuro: casilla (si se puede preparar), icono de escuela, nombre (abre su ficha), nivel y escuela, tiempo,
// alcance, duración, componentes y el resumen
function Row({ item, onOpen, href }: { item: SpellRowItem; onOpen: SpellOpener; href: (ref: Ref) => string }) {
  const s = item.spell;
  const name = s ? (s.nameEs ?? s.name) : item.name;
  const checkId = useId();

  return (
    <li className={`flex gap-3 py-3 ${item.dimmed ? "opacity-50" : ""}`}>
      {item.check && (
        <span className="pt-0.5" title={item.check.disabled ? item.check.reason : undefined}>
          {/* Casilla de 16 px con zona pulsable de 24 × 32 px (la etiqueta la reenvía a la casilla) */}
          <label className="relative inline-flex h-4 w-4 after:absolute after:left-1/2 after:top-1/2 after:h-8 after:w-6 after:-translate-x-1/2 after:-translate-y-1/2">
            <input
              id={checkId}
              type="checkbox"
              className="h-4 w-4 accent-brand disabled:cursor-not-allowed"
              checked={item.check.checked}
              disabled={item.check.disabled}
              onChange={item.check.onChange}
              aria-label={item.check.label ?? `${item.check.checked ? "Dejar de preparar" : "Preparar"} ${name}`}
              aria-describedby={item.check.disabled && item.check.reason ? `${checkId}-why` : undefined}
            />
          </label>
          {item.check.disabled && item.check.reason && <span id={`${checkId}-why`} className="sr-only">{item.check.reason}</span>}
        </span>
      )}
      <RoundIcon kind="school" id={s?.data.school} label={item.name} size={36} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <a
            href={href(item.ref)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onOpen(item.ref, e.currentTarget);
            }}
            className="relative inline-block py-0.5 font-semibold text-fg after:absolute after:inset-x-0 after:-inset-y-2 after:content-[''] hover:text-brand-soft hover:underline"
          >
            {name}
          </a>
          {s && (
            <span className="text-xs text-muted">
              {spellLevelLabel(s.data.level)} · {spellSchoolName(s.data.school)}
              {s.data.ritual && " · Ritual"}
            </span>
          )}
          {item.origin && (
            <span className="flex items-center gap-1 rounded border border-line px-1.5 text-xs text-muted">
              <Lock size={10} aria-hidden="true" /> {item.origin}
            </span>
          )}
        </div>
        {s && (
          <p className="mt-0.5 flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
            <Meta label="Tiempo" value={s.data.time} icon={Clock} />
            <Meta label="Alcance" value={s.data.range} icon={Crosshair} />
            <Meta label="Duración" value={s.data.duration} icon={Hourglass} />
            <Meta label="Componentes" value={s.data.components} icon={Shapes} />
          </p>
        )}
        {s?.summary && <p className="mt-1 line-clamp-2 text-sm text-fg/80">{s.summary}</p>}
      </div>
      {item.action && <div className="shrink-0 self-center">{item.action}</div>}
    </li>
  );
}

/* Fila compacta, para elegir conjuros: casilla, icono, nombre, nivel y escuela, y alcance y duración (lo que más pesa al
   comparar). El resto de datos y el resumen se despliegan en la propia fila; la ficha completa sigue a un clic. Lo
   elegido se resalta. */
function CompactRow({ item, onOpen, href }: { item: SpellRowItem; onOpen: SpellOpener; href: (ref: Ref) => string }) {
  const s = item.spell;
  const name = s ? (s.nameEs ?? s.name) : item.name;
  const checkId = useId();
  const [open, setOpen] = useState(false);
  const chosen = !!item.check?.checked && !item.check.disabled;
  const quick = s ? [s.data.range, s.data.duration].filter(Boolean).join(" · ") : "";

  return (
    <li className={`rounded-lg border transition-colors ${chosen ? "border-brand/60 bg-brand/10" : "border-transparent"} ${item.dimmed ? "opacity-50" : ""}`}>
      <div className="flex items-center gap-3 px-2 py-2">
        {item.check && (
          <span title={item.check.disabled ? item.check.reason : undefined}>
            <label className="relative inline-flex h-4 w-4 after:absolute after:left-1/2 after:top-1/2 after:h-8 after:w-6 after:-translate-x-1/2 after:-translate-y-1/2">
              <input
                id={checkId}
                type="checkbox"
                className="h-4 w-4 accent-brand disabled:cursor-not-allowed"
                checked={item.check.checked}
                disabled={item.check.disabled}
                onChange={item.check.onChange}
                aria-label={item.check.label ?? `${item.check.checked ? "Dejar de preparar" : "Preparar"} ${name}`}
                aria-describedby={item.check.disabled && item.check.reason ? `${checkId}-why` : undefined}
              />
            </label>
            {item.check.disabled && item.check.reason && <span id={`${checkId}-why`} className="sr-only">{item.check.reason}</span>}
          </span>
        )}
        <RoundIcon kind="school" id={s?.data.school} label={item.name} size={30} />
        {/* Toda la zona del texto despliega los detalles */}
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${checkId}-more`}
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-md py-0.5 text-left"
        >
          <span className="min-w-0 flex-1">
            <span className="flex flex-wrap items-baseline gap-x-2">
              <span className="font-semibold text-fg">{name}</span>
              {s && (
                <span className="text-xs text-muted">
                  {spellLevelLabel(s.data.level)} · {spellSchoolName(s.data.school)}{s.data.ritual && " · Ritual"}
                </span>
              )}
            </span>
            {quick && <span className="block truncate text-xs text-muted">{quick}</span>}
          </span>
          {chosen && (
            <span className="hidden shrink-0 items-center gap-1 rounded-full bg-brand px-2 py-0.5 text-xs font-bold text-white sm:flex">
              <Check size={11} strokeWidth={3} aria-hidden="true" /> Elegido
            </span>
          )}
          {item.origin && (
            <span className="hidden shrink-0 items-center gap-1 rounded border border-line px-1.5 text-xs text-muted sm:flex">
              <Lock size={10} aria-hidden="true" /> {item.origin}
            </span>
          )}
          <ChevronDown size={16} aria-hidden="true" className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`} />
          <span className="sr-only">{open ? "Ocultar detalles" : "Ver detalles"}</span>
        </button>
      </div>
      {open && (
        <div id={`${checkId}-more`} className="animate-fade-in border-t border-line/60 px-2 pb-3 pt-2 sm:pl-[4.25rem]">
          {s && (
            <p className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-muted">
              <Meta label="Tiempo" value={s.data.time} icon={Clock} />
              <Meta label="Alcance" value={s.data.range} icon={Crosshair} />
              <Meta label="Duración" value={s.data.duration} icon={Hourglass} />
              <Meta label="Componentes" value={s.data.components} icon={Shapes} />
            </p>
          )}
          {s?.summary && <p className="mt-1.5 text-sm text-fg/85">{s.summary}</p>}
          <a
            href={href(item.ref)}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
              e.preventDefault();
              onOpen(item.ref, e.currentTarget);
            }}
            className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline"
          >
            <BookOpen size={14} aria-hidden="true" /> Ver ficha completa
          </a>
        </div>
      )}
    </li>
  );
}

// Lista de conjuros de la pestaña Conjuros (y de la elección de conjuros del creador y de subir de nivel). `href`:
// enlace de la ficha de cada conjuro (por defecto, el de la pestaña). `compact`: filas plegables, para elegir
export default function SpellList({ items, empty, onOpen, href = spellHref, compact = false }: {
  items: SpellRowItem[];
  empty: string;
  onOpen: SpellOpener;
  href?: (ref: Ref) => string;
  compact?: boolean;
}) {
  if (items.length === 0) return <p className="py-3 text-sm text-muted">{empty}</p>;
  if (compact)
    return (
      <ul className="space-y-1">
        {items.map((it) => <CompactRow key={refKey(it.ref)} item={it} onOpen={onOpen} href={href} />)}
      </ul>
    );
  return (
    <ul className="divide-y divide-line">
      {items.map((it) => <Row key={refKey(it.ref)} item={it} onOpen={onOpen} href={href} />)}
    </ul>
  );
}
