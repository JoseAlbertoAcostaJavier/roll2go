"use client";

import { Check, LoaderCircle } from "lucide-react";
import { primaryButton } from "@/app/components/ui/formStyles";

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
        dirty ? "sticky bottom-3 border-line-strong bg-panel shadow-[0_12px_30px_rgba(0,0,0,0.6)]" : "border-transparent"
      }`}
    >
      <button type="submit" disabled={loading || !dirty} className={primaryButton}>
        {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
        {label}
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
