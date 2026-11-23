"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Search } from "lucide-react";
import MaskIcon from "@/app/components/ui/MaskIcon";

export type SearchMenuItem = {
  id: string;
  label: string;
  /** Icono de máscara (el del estado o el tipo de daño), el mismo que en el diálogo de estados. */
  icon?: string | null;
  selected?: boolean;
  disabled?: boolean;
  title?: string;
  onPick: () => void;
};

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/* Desplegable de la ficha con un buscador arriba (Defensas y «Añadir estado»): opciones compactas con su icono y una
   marca si están puestas. El buscador recibe el foco al abrirse; Escape lo cierra el contenedor (useDismiss). */
export default function SearchMenu({ label, items, className, placeholder = "Buscar…", footer }: {
  label: string;
  items: SearchMenuItem[];
  /** Posición del panel (absolute …). */
  className: string;
  placeholder?: string;
  footer?: React.ReactNode;
}) {
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => input.current?.focus(), []);
  const needle = fold(q.trim());
  const shown = needle ? items.filter((i) => fold(i.label).includes(needle)) : items;

  return (
    <div className={`z-40 flex max-h-80 animate-pop flex-col overflow-hidden rounded-lg border border-line-strong bg-overlay shadow-overlay print:hidden ${className}`}>
      <div className="relative shrink-0 border-b border-line p-1.5">
        <Search size={14} aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref={input}
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          aria-label={`Buscar en ${label}`}
          className="h-8 w-full rounded-md bg-surface-inset pl-7 pr-2 text-sm text-fg placeholder:text-muted focus:outline-2 focus:outline-brand-soft [&::-webkit-search-cancel-button]:appearance-none"
        />
      </div>
      <ul role="listbox" aria-multiselectable="true" aria-label={label} className="min-h-0 flex-1 overflow-y-auto py-1">
        {shown.map((o) => (
          <li key={o.id} role="option" aria-selected={!!o.selected}>
            <button
              type="button"
              disabled={o.disabled}
              title={o.title}
              onClick={o.onPick}
              className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-sm font-semibold text-fg transition-colors enabled:hover:bg-surface disabled:text-muted"
            >
              <span className="grid size-4 shrink-0 place-items-center">
                {o.icon ? <MaskIcon src={o.icon} size={15} className="text-brand-soft" /> : <span aria-hidden="true" className="size-1.5 rounded-full bg-line-strong" />}
              </span>
              <span className="min-w-0 flex-1 truncate">{o.label}</span>
              {o.selected && <Check size={14} strokeWidth={3} aria-hidden="true" className="shrink-0 text-brand-soft" />}
            </button>
          </li>
        ))}
        {shown.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nada coincide.</li>}
      </ul>
      {footer}
    </div>
  );
}
