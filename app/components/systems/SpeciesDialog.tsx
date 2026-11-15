"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import StatDialog from "@/app/components/characters/sheet/StatDialog";
import { catalogButton } from "./catalogStyles";

// «Ver detalles» de una especie: su descripción completa en un diálogo, en el <body> para que la tarjeta (con su recorte y su
// capa) no lo encierre
export default function SpeciesDialog({ name, book, description, translated }: { name: string; book: string; description: string; translated: boolean }) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  return (
    <>
      <button type="button" className={catalogButton} onClick={(e) => setOpener(e.currentTarget)}>Ver detalles</button>
      {opener && createPortal(
        <StatDialog title={name} description="" onClose={() => setOpener(null)} opener={opener}>
          <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">
            {book} {!translated && <UntranslatedTag className="ml-2" />}
          </p>
          {description ? <Bbcode source={description} className="text-sm" /> : <p className="text-sm text-muted">Sin descripción.</p>}
        </StatDialog>,
        document.body,
      )}
    </>
  );
}
