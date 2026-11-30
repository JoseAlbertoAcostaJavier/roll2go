"use client";

import { useRef, useState } from "react";
import { EllipsisVertical } from "lucide-react";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import useDismiss from "@/app/components/ui/useDismiss";

/* Menú «⋯» de la cabecera de una campaña para el jugador. Guarda las acciones poco frecuentes y destructivas, como
   «Abandonar campaña», que antes era un enlace rojo suelto en la columna del Resumen (auditoría UI/UX 30-11, CAMP-02).
   Sigue pidiendo confirmación. */
export default function CampaignMenu({ campaignId, userId }: { campaignId: string; userId: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false));

  return (
    <div ref={box} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="campaign-menu"
        aria-label="Más opciones de la campaña"
        className="inline-flex size-10 items-center justify-center rounded-md border border-line-strong text-muted transition-colors hover:bg-surface hover:text-fg"
      >
        <EllipsisVertical size={18} aria-hidden="true" />
      </button>
      {open && (
        <div id="campaign-menu" className="absolute right-0 top-full z-30 mt-1 w-72 animate-pop rounded-lg border border-line-strong bg-overlay p-3 shadow-overlay">
          <ConfirmAction
            url={`/api/campaigns/${campaignId}/members/${userId}`}
            label="Abandonar campaña"
            question="¿Seguro? Tus personajes se quedarán sin campaña."
            confirmLabel="Sí, abandonar"
            redirectTo="/campaigns"
            tone="danger"
          />
        </div>
      )}
    </div>
  );
}
