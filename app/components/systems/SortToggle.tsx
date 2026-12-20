"use client";

/* Orden de un listado del compendio: control segmentado, aparte de la barra de filtros (Dotes, Conjuros). */
export default function SortToggle<T extends string>({ options, value, onChange }: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label="Ordenar por" className="flex items-center gap-2 text-xs font-semibold text-muted">
      <span aria-hidden="true">Ordenar por</span>
      <span className="inline-flex rounded-md border border-line-strong bg-surface p-0.5">
        {options.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={value === s.id}
            onClick={() => onChange(s.id)}
            className={`rounded px-3 py-1 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-brand-soft ${value === s.id ? "bg-brand/10 text-fg ring-1 ring-brand" : "text-muted hover:bg-line hover:text-fg"}`}
          >
            {s.label}
          </button>
        ))}
      </span>
    </div>
  );
}
