"use client";

import { useSetSheetParams } from "./SheetTabContext";

const chip = (on: boolean) =>
  `min-h-9 shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs font-semibold transition-colors ${
    on ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
  }`;

// Chips de sección (Inventario): botones de filtro que cambian la sección en la vista en memoria, sin navegar. En móvil
// se desplazan en horizontal. No se imprimen.
export default function SectionChips<T extends string>({ chips, active, label }: {
  chips: readonly { id: T; label: string }[];
  active: T;
  label: string;
}) {
  const setSheetParams = useSetSheetParams();
  return (
    <div role="group" aria-label={label} className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] print:hidden [&::-webkit-scrollbar]:hidden">
      {chips.map((c) => (
        <button
          key={c.id}
          type="button"
          aria-pressed={c.id === active}
          onClick={() => setSheetParams({ seccion: c.id === "todo" ? null : c.id })}
          className={chip(c.id === active)}
        >
          {c.label}
        </button>
      ))}
    </div>
  );
}
