"use client";

import { useState } from "react";
import { LoaderCircle, Trash2, TriangleAlert } from "lucide-react";
import Dialog, { dialogDanger, dialogSecondary, WarningIcon } from "@/app/components/ui/Dialog";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";

type Usage = { characters: number; dependents: number };

/* Botón de borrar algo que otros pueden estar usando. Al abrir la ventana se cuenta quién lo usa, para decir qué va a pasar:
   si hay alguien, se conserva sin ofrecerse en vez de borrarse. */
export default function DeleteWithUsage<Done>({ url, name, titles, unused, kept, keepLabel, keepQuery = "", usedBy, onDone }: {
  /** Dirección del DELETE; el uso se pide en `<url>/usage`. */
  url: string;
  name: string;
  titles: { remove: string; keep: string };
  /** Qué pasa si no lo usa nadie. */
  unused: string;
  /** Qué pasa si se usa, después de «Lo usan 3 personajes, así que». */
  kept: string;
  keepLabel: string;
  keepQuery?: string;
  /** Quién depende de él si no lo usa ningún personaje. */
  usedBy?: string;
  onDone: (result: Done) => void;
}) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const keeps = !!usage && (usage.characters > 0 || usage.dependents > 0);

  async function request<T>(to: string, method: "GET" | "DELETE"): Promise<T | null> {
    try {
      const res = await fetch(to, { method });
      const data = await res.json().catch(() => null);
      if (res.ok) return data as T;
      setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
    } catch {
      setError("No se pudo conectar con el servidor.");
    }
    return null;
  }

  async function open(button: HTMLElement) {
    setOpener(button);
    setUsage(null);
    setError("");
    setUsage(await request<Usage>(`${url}/usage`, "GET"));
  }

  async function remove() {
    if (loading) return;
    setLoading(true);
    setError("");
    const done = await request<Done>(`${url}${keeps ? keepQuery : ""}`, "DELETE");
    setLoading(false);
    if (!done) return;
    setOpener(null);
    onDone(done);
  }

  return (
    <>
      <button type="button" onClick={(e) => open(e.currentTarget)} aria-haspopup="dialog" className={secondaryButtonSm}>
        <Trash2 size={14} aria-hidden="true" /> Borrar
      </button>
      {opener && (
        <Dialog
          title={keeps ? titles.keep : titles.remove} opener={opener} size="md"
          onClose={() => !loading && setOpener(null)}
          icon={<WarningIcon><TriangleAlert size={20} aria-hidden="true" /></WarningIcon>}
        >
          <div aria-live="polite" className="text-sm text-muted">
            <p className="mb-2 font-semibold text-fg wrap-anywhere">{name}</p>
            {!usage && !error && <p>Comprobando si lo usa algún personaje…</p>}
            {usage && !keeps && <p>No lo usa ningún personaje. {unused}</p>}
            {usage && keeps && (
              <p>
                {usage.characters === 0 ? (usedBy ?? "Otro de tus libros depende de él") : usage.characters === 1 ? "Lo usa 1 personaje" : `Lo usan ${usage.characters} personajes`}, así
                que {kept}
              </p>
            )}
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-brand-soft">{error}</p>}
          <div className="mt-6 flex flex-wrap justify-end gap-3">
            <button type="button" data-autofocus onClick={() => setOpener(null)} disabled={loading} className={dialogSecondary}>Cancelar</button>
            <button type="button" onClick={remove} disabled={!usage || loading} className={dialogDanger}>
              {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {keeps ? keepLabel : "Borrar definitivamente"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
