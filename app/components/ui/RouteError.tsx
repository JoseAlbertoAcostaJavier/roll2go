"use client";

import { useEffect } from "react";
import { RotateCcw, TriangleAlert } from "lucide-react";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";

/* Contenido de los `error.tsx` de cada sección: dice qué no se ha podido cargar y ofrece reintentar. */
export default function RouteError({ title, error, retry }: {
  /** Qué ha fallado, en positivo: «No se ha podido cargar la ficha». */
  title: string;
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto flex max-w-lg flex-col items-center gap-3 px-5 py-16 text-center">
      <TriangleAlert size={28} className="text-brand-soft" aria-hidden="true" />
      <h1 className="font-heading text-2xl font-extrabold">{title}</h1>
      <p className="text-sm text-muted">Puede ser un fallo momentáneo de conexión. Vuelve a intentarlo en unos segundos.</p>
      <button type="button" onClick={() => retry()} className={`${secondaryButtonSm} mt-2`}>
        <RotateCcw size={14} aria-hidden="true" /> Reintentar
      </button>
    </div>
  );
}
