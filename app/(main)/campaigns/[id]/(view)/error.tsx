"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";

/* Fallo al cargar una pestaña de la campaña (p. ej. la base de datos no responde): la cabecera se queda. */
export default function CampaignTabError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-4 py-10 text-center">
      <TriangleAlert size={28} className="text-brand-soft" aria-hidden="true" />
      <h2 className="font-heading text-lg font-bold">No se ha podido cargar esta sección</h2>
      <p className="max-w-md text-sm text-muted">Puede ser un fallo momentáneo de conexión. Vuelve a intentarlo en unos segundos.</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <button type="button" onClick={() => retry()} className={`${secondaryButtonSm} min-h-10`}>
          <RotateCcw size={14} aria-hidden="true" /> Reintentar
        </button>
        <Link href="/campaigns" className="flex items-center px-3 text-sm text-muted hover:text-fg">
          Ir a Mis campañas
        </Link>
      </div>
    </div>
  );
}
