"use client";

import { useId, useState, useSyncExternalStore } from "react";
import { ChevronDown, Lock, LoaderCircle } from "lucide-react";
import { field, secondaryButtonSm } from "@/app/components/ui/formStyles";

const KEY = "roll2go:dm-notes-open";
const noop = () => () => {};
// Si el DM la dejó abierta en este navegador (en el servidor, cerrada)
const storedOpen = () => {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
};

/* Notas privadas del DM en el resumen: plegadas por defecto (muchos DM comparten pantalla en la sesión 0 o por
   Discord) y editables en el sitio, sin pasar por los ajustes de la campaña. Abierto o cerrado se recuerda por
   navegador. */
export default function DmNotes({ campaignId, initial }: { campaignId: string; initial: string }) {
  const uid = useId();
  const stored = useSyncExternalStore(noop, storedOpen, () => false);
  const [override, setOverride] = useState<boolean | null>(null);
  const open = override ?? stored;
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  function toggle() {
    const next = !open;
    setOverride(next);
    try {
      localStorage.setItem(KEY, next ? "1" : "0");
    } catch {
      // Sin almacenamiento: no se recuerda
    }
  }

  async function save() {
    setState("saving");
    setError("");
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/notes`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: text }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.errors?.notes ?? data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        setState("error");
        return;
      }
      setSaved(text);
      setEditing(false);
      setState("saved");
    } catch {
      setError("No se pudo conectar con el servidor.");
      setState("error");
    }
  }

  return (
    <section aria-labelledby={`${uid}-title`} className="rounded-xl border border-line bg-surface">
      <h2 id={`${uid}-title`}>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls={`${uid}-body`}
          className="flex min-h-12 w-full items-center gap-2 px-4 text-left font-heading font-bold"
        >
          <Lock size={14} className="text-muted" aria-hidden="true" />
          <span className="flex-1">Notas del DM</span>
          <span className="text-xs font-normal text-muted">Solo las ves tú</span>
          <ChevronDown size={16} aria-hidden="true" className={`text-muted transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </h2>
      <div id={`${uid}-body`} hidden={!open} className="border-t border-line p-4">
        {editing ? (
          <>
            <label htmlFor={`${uid}-text`} className="sr-only">Notas del DM</label>
            <textarea
              id={`${uid}-text`}
              rows={8}
              maxLength={20000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
              className={field}
            />
            {error && <p role="alert" className="mt-2 text-sm text-brand-soft">{error}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="button" onClick={save} disabled={state === "saving"} className={`${secondaryButtonSm} min-h-10`}>
                {state === "saving" && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
                Guardar notas
              </button>
              <button
                type="button"
                onClick={() => {
                  setText(saved);
                  setEditing(false);
                  setError("");
                }}
                className="min-h-10 px-2 text-sm text-muted hover:text-fg"
              >
                Cancelar
              </button>
            </div>
          </>
        ) : (
          <>
            {saved ? (
              <p className="whitespace-pre-wrap break-words text-sm">{saved}</p>
            ) : (
              <p className="text-sm text-muted">Apunta aquí PNJ, ganchos y secretos de la campaña.</p>
            )}
            <div className="mt-3 flex items-center gap-3">
              <button type="button" onClick={() => setEditing(true)} className={`${secondaryButtonSm} min-h-10`}>
                {saved ? "Editar notas" : "Escribir notas"}
              </button>
              <span role="status" className="text-xs text-success">{state === "saved" ? "Guardado" : ""}</span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
