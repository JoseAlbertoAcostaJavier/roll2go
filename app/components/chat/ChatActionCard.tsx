"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle, Wand2 } from "lucide-react";
import type { AssistantAction } from "@/lib/shared/assistantActions";

/* Cambio en la ficha que propone el asistente (fase 6). No se aplica hasta que el usuario pulsa «Aplicar»; el servidor
   vuelve a comprobar que nada ha cambiado desde la propuesta. Al aplicarse, la página se refresca para que la ficha lo
   muestre. */
export default function ChatActionCard({ action }: { action: AssistantAction }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "applying" | "applied" | "discarded">("idle");
  const [error, setError] = useState("");

  async function apply() {
    setState("applying");
    setError("");
    try {
      const res = await fetch("/api/chat/actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo aplicar el cambio.");
      setState("applied");
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo aplicar el cambio.");
      setState("idle");
    }
  }

  return (
    <div className="mt-2.5 rounded-lg border border-line-strong bg-panel p-3 text-sm" role="group" aria-label={`Cambio propuesto: ${action.label}`}>
      <p className="flex items-start gap-2 font-semibold text-fg">
        <Wand2 size={16} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
        <span>{action.label}</span>
      </p>
      {action.changes.length > 0 && (
        <ul className="mt-1.5 space-y-0.5 pl-6 text-muted">
          {action.changes.map((c) => <li key={c}>{c}</li>)}
        </ul>
      )}
      {error && <p className="mt-2 text-danger" role="alert">{error}</p>}
      <div className="mt-2.5 flex flex-wrap items-center gap-2" aria-live="polite">
        {state === "applied" ? (
          <span className="flex items-center gap-1.5 font-semibold text-success">
            <Check size={16} aria-hidden="true" /> Aplicado en la ficha
          </span>
        ) : state === "discarded" ? (
          <span className="text-muted">Descartado: la ficha no ha cambiado.</span>
        ) : (
          <>
            <button
              onClick={apply}
              disabled={state === "applying"}
              className="flex min-h-9 items-center gap-1.5 rounded-md bg-brand px-3 font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-60"
            >
              {state === "applying" && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} Aplicar
            </button>
            <button
              onClick={() => setState("discarded")}
              disabled={state === "applying"}
              className="min-h-9 rounded-md border border-line px-3 transition-colors hover:border-brand"
            >
              Descartar
            </button>
          </>
        )}
      </div>
    </div>
  );
}
