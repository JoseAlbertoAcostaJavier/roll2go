"use client";

import { Check, LoaderCircle } from "lucide-react";
import { primaryButton } from "@/app/components/ui/formStyles";

// Sin cambios, el botón no se pinta como un rojo apagado (parecía roto y su etiqueta apenas se leía): queda neutro y lo dice
const idleButton =
  "flex items-center gap-2 rounded-md border border-line bg-panel-raised px-5 py-2.5 font-heading font-bold text-muted";

/* Barra de guardado de los formularios de ajustes. Va al final del formulario y, mientras hay cambios sin guardar, se
   queda pegada abajo (sticky): ocupa su propio sitio, así que nunca tapa el último campo. Al guardar, confirma. */
export default function SaveBar({
  dirty, loading, saved, error, label = "Guardar cambios", onDiscard, children,
}: {
  dirty: boolean;
  loading: boolean;
  saved: boolean;
  error?: string;
  label?: string;
  onDiscard?: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`z-20 -mx-1 mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border px-4 py-3 transition-colors ${
        dirty ? "sticky bottom-3 border-line-strong bg-overlay shadow-overlay" : "border-transparent"
      }`}
    >
      <button type="submit" disabled={loading || !dirty} className={dirty || loading ? primaryButton : idleButton}>
        {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        {dirty || loading ? label : "Sin cambios"}
      </button>
      {dirty && onDiscard && (
        <button type="button" onClick={onDiscard} disabled={loading} className="text-sm font-semibold text-muted transition-colors hover:text-fg">
          Descartar
        </button>
      )}
      <p role="status" className="min-w-48 flex-1 text-sm">
        {error ? (
          <span className="text-danger">{error}</span>
        ) : dirty ? (
          <span className="text-muted">Tienes cambios sin guardar.</span>
        ) : saved ? (
          <span className="inline-flex animate-fade-in items-center gap-1.5 text-success">
            <Check size={16} aria-hidden="true" /> Cambios guardados.
          </span>
        ) : null}
      </p>
      {children}
    </div>
  );
}
