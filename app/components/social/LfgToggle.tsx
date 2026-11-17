"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

/* Tu propio «Buscando grupo», activable desde Social. Se guarda al momento (sin botón de guardar). */
export default function LfgToggle({ initial }: { initial: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function toggle(next: boolean) {
    setOn(next);
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/profile/lfg", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lookingForGroup: next }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setOn(!next);
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      router.refresh();
    } catch {
      setOn(!next);
      setError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <label className="flex cursor-pointer items-center justify-between gap-4">
        <span className="min-w-0">
          <span className="flex items-center gap-2 font-semibold text-fg">
            Busco grupo
            {loading && <LoaderCircle size={14} className="animate-spin text-muted" aria-hidden="true" />}
          </span>
          <span className="block text-sm text-muted" aria-live="polite">
            {on ? "Tus amigos te ven en su lista de «Buscando grupo»." : "Actívalo si quieres unirte a una partida."}
          </span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={loading}
          onChange={(e) => void toggle(e.target.checked)}
          className="peer sr-only"
        />
        <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-surface transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft peer-disabled:opacity-60 after:absolute after:left-0.5 after:top-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition-transform after:content-[''] peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
      </label>
      {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
    </div>
  );
}
