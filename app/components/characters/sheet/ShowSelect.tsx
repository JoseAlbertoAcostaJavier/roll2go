"use client";

import { useSetSheetParams, useSheetParam } from "./SheetTabContext";

// Filtro «Mostrar» de las pestañas de la ficha. El valor vive en la vista en memoria (`filtro`, `seccion`): cambiarlo no
// navega ni va al servidor; los bloques ya están en la página y `ShownFor` / `OrderedSection showFor` los muestran u
// ocultan al momento.
export default function ShowSelect({ label, param, options }: {
  label: string;
  /** Parámetro de la vista que guarda el filtro; «todo» es el valor por defecto y no se escribe. */
  param: string;
  options: { id: string; label: string }[];
}) {
  const value = useSheetParam(param, options.map((o) => o.id));
  const setSheetParams = useSetSheetParams();
  return (
    <label className="flex shrink-0 items-center gap-2 text-xs font-semibold text-muted print:hidden">
      Mostrar
      <select
        aria-label={label}
        value={value}
        onChange={(e) => setSheetParams({ [param]: e.target.value === "todo" ? null : e.target.value })}
        className="min-h-10 rounded-md border border-line-strong bg-surface-inset px-2 py-2 text-sm font-semibold text-fg focus:border-brand focus:outline-none"
      >
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
}
