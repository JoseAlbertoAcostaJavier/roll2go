"use client";

import { useId, useState } from "react";
import { LoaderCircle, TrendingUp } from "lucide-react";
import Dialog from "@/app/components/ui/Dialog";
import { field, labelClass, primaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";

/* Subida por hitos: el DM decide que el grupo sube a un nivel y cada jugador recibe un aviso con el acceso directo a
   subir su personaje. No toca ninguna ficha: cada jugador sube el suyo, con sus elecciones. */
export default function MilestoneLevelUp({ campaignId, suggested }: { campaignId: string; suggested: number }) {
  const uid = useId();
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [level, setLevel] = useState(String(Math.min(20, Math.max(2, suggested))));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<number | null>(null);

  async function send() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/milestone`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ level: Number(level) }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      setDone(data.notified ?? 0);
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          setDone(null);
          setError("");
          setOpener(e.currentTarget);
        }}
        aria-haspopup="dialog"
        className={`${secondaryButtonSm} min-h-10`}
      >
        <TrendingUp size={14} aria-hidden="true" /> Subir de nivel al grupo
      </button>
      {opener && (
        <Dialog title="Subir de nivel al grupo" opener={opener} onClose={() => !loading && setOpener(null)} size="md">
          {done === null ? (
            <>
              <p className="mb-4 text-sm text-muted">
                Cada jugador con un personaje por debajo de ese nivel recibirá un aviso para subirlo. Las fichas no se
                cambian solas: cada uno elige sus mejoras.
              </p>
              <label htmlFor={`${uid}-level`} className={labelClass}>Nuevo nivel del grupo</label>
              <input
                id={`${uid}-level`}
                type="number"
                inputMode="numeric"
                min={2}
                max={20}
                value={level}
                onChange={(e) => setLevel(e.target.value)}
                data-autofocus
                className={`${field} max-w-32`}
              />
              {error && <p role="alert" className="mt-2 text-sm text-brand-soft">{error}</p>}
              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button type="button" onClick={() => setOpener(null)} disabled={loading} className={`${secondaryButtonSm} min-h-10`}>
                  Cancelar
                </button>
                <button type="button" onClick={send} disabled={loading} className={primaryButton}>
                  {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                  Avisar al grupo
                </button>
              </div>
            </>
          ) : (
            <>
              <p role="status" className="mb-6 text-sm">
                {done === 0
                  ? "Todos los personajes ya están en ese nivel o por encima: no se ha avisado a nadie."
                  : `Se ha avisado ${done === 1 ? "a 1 jugador" : `a ${done} jugadores`} para que suban su personaje a nivel ${level}.`}
              </p>
              <div className="flex justify-end">
                <button type="button" data-autofocus onClick={() => setOpener(null)} className={`${secondaryButtonSm} min-h-10`}>
                  Cerrar
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
