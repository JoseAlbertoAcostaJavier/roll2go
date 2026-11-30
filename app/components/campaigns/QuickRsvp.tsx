"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, LoaderCircle } from "lucide-react";
import SessionDate from "@/app/components/campaigns/SessionDate";
import { RSVP_ANSWERS, RSVP_LABELS, type RsvpAnswer } from "@/lib/shared/campaignSession";

/* Respuesta rápida a «¿Asistirás?» desde el bloque «Tu personaje en …» del Resumen (auditoría UI/UX 30-11, CAMP-05). Usa
   la misma API que la tarjeta de la próxima sesión y refresca la página para que las dos digan lo mismo. */
export default function QuickRsvp({ campaignId, at, initial }: { campaignId: string; at: string; initial: RsvpAnswer | null }) {
  const router = useRouter();
  const [mine, setMine] = useState<RsvpAnswer | null>(initial);
  const [busy, setBusy] = useState<RsvpAnswer | null>(null);
  const [error, setError] = useState("");

  async function answer(a: RsvpAnswer) {
    const before = mine;
    setMine(a);
    setBusy(a);
    setError("");
    try {
      const res = await fetch(`/api/campaigns/${campaignId}/session/rsvp`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answer: a, at }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? "No se pudo guardar.");
      router.refresh();
    } catch (e) {
      setMine(before);
      setError(e instanceof Error ? e.message : "No se pudo guardar.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="w-full border-t border-line pt-3 text-sm">
      <p id={`quick-rsvp-${campaignId}`} className="mb-2 text-muted">
        Próxima sesión: <strong className="font-semibold text-fg"><SessionDate iso={at} /></strong>
        {mine === null ? " · ¿asistirás?" : <> · tu respuesta: <strong className="font-semibold text-fg">{RSVP_LABELS[mine]}</strong></>}
      </p>
      <div role="group" aria-labelledby={`quick-rsvp-${campaignId}`} className="flex flex-wrap gap-2">
        {RSVP_ANSWERS.map((a) => (
          <button
            key={a}
            type="button"
            aria-pressed={mine === a}
            disabled={busy !== null}
            onClick={() => answer(a)}
            className={`flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 font-semibold transition-colors disabled:opacity-60 ${
              mine === a ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:border-fg hover:text-fg"
            }`}
          >
            {busy === a ? <LoaderCircle size={14} className="animate-spin" aria-hidden="true" /> : mine === a && <Check size={14} className="text-brand-soft" aria-hidden="true" />}
            {RSVP_LABELS[a]}
          </button>
        ))}
      </div>
      {error && <p role="alert" className="mt-2 text-danger">{error}</p>}
    </div>
  );
}
