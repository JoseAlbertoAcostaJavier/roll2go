"use client";

import { useId, useRef, useState } from "react";
import { EllipsisVertical } from "lucide-react";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import useDismiss from "@/app/components/ui/useDismiss";

/* Menú «⋯» de una entrada del diario: guarda «Borrar», que antes iba en rojo al lado de «Editar» en cada entrada
   (auditoría UI/UX 30-11, CAMP-09). Sigue pidiendo confirmación dentro del menú. */
export default function LogEntryMenu({ url, mine }: {
  url: string;
  /** La nota es de quien mira; si no, la borra el DM como moderación y se avisa. */
  mine: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useDismiss(box, open, () => setOpen(false));

  return (
    <div ref={box} className="relative -my-2.5 ml-auto">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label="Más opciones de la entrada"
        className="inline-flex size-10 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-fg"
      >
        <EllipsisVertical size={18} aria-hidden="true" />
      </button>
      {open && (
        <div id={menuId} className="absolute right-0 top-full z-30 mt-1 w-72 animate-pop rounded-lg border border-line-strong bg-overlay p-3 shadow-overlay">
          <ConfirmAction
            url={url}
            label={mine ? "Borrar entrada" : "Borrar como DM"}
            question={mine ? "¿Borrar esta nota?" : "¿Borrar la nota de otro participante? Su autor la perderá."}
            confirmLabel="Sí, borrar"
            tone="danger"
          />
        </div>
      )}
    </div>
  );
}
