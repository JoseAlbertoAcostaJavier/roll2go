"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Map as MapIcon, Trash2, UserRound } from "lucide-react";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { classGlyphSrc } from "@/lib/utils/icons";
import { classGradient, draftProgressText } from "@/lib/utils/characterCards";
import { timeAgo } from "@/lib/utils/timeAgo";

export type DraftCardData = {
  id: string;
  href: string;
  systemId: string;
  systemName: string;
  campaign: { id: string; name: string; available: boolean } | null;
  name: string;
  line: string;
  classIcon: string;
  stepsDone: number;
  stepsTotal: number;
  updatedAt: string;
};

/* Tarjeta de un personaje a medio crear (va en el carrusel de borradores): avatar con el icono de su clase sobre el tono
   de la clase (o una silueta genérica si aún no tiene), cuánto lleva y, en el pie, las dos acciones: descartarlo (con
   confirmación) o seguir creándolo. */
export default function DraftCard({ draft: d }: { draft: DraftCardData }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const blocked = d.campaign !== null && !d.campaign.available;
  const pct = d.stepsTotal ? Math.round((d.stepsDone / d.stepsTotal) * 100) : 0;

  async function discard() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/characters/drafts/${d.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      router.refresh();
    } catch {
      setError("No se pudo descartar. Inténtalo de nuevo.");
      setBusy(false);
    }
  }

  return (
    <article className="group/draft flex h-full flex-col overflow-hidden rounded-xl border border-dashed border-line-strong bg-panel/70 transition-colors hover:border-brand-soft/60">
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex gap-3.5">
          <div aria-hidden="true" style={{ backgroundImage: classGradient(d.classIcon) }} className="grid size-14 shrink-0 place-items-center rounded-lg border border-white/10">
            {d.classIcon ? <MaskIcon src={classGlyphSrc(d.classIcon)} size={32} className="text-fg" /> : <UserRound size={26} className="text-muted" />}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <h3 className="min-w-0 truncate font-heading text-lg font-extrabold leading-tight text-fg">{d.name || "Sin nombre"}</h3>
            </div>
            <p className="truncate text-sm text-muted">{d.line || "Aún sin especie ni clase"}</p>
            <p className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 text-meta text-muted">
              <span>{d.systemName}</span>
              {d.campaign && (
                <span className="flex min-w-0 items-center gap-1">
                  <MapIcon size={12} aria-hidden="true" />
                  <span className="truncate">{d.campaign.name}</span>
                </span>
              )}
            </p>
          </div>
        </div>

        {d.stepsTotal > 0 && (
          <div>
            <p className="mb-1.5 flex justify-between gap-2 text-meta">
              <span className={pct === 100 ? "font-semibold text-brand-soft" : "text-muted"}>{draftProgressText(d.stepsDone, d.stepsTotal)}</span>
              {/* El «hace X» depende del reloj: puede cambiar entre el servidor y el navegador */}
              <time dateTime={d.updatedAt} suppressHydrationWarning className="text-muted">{timeAgo(d.updatedAt)}</time>
            </p>
            <div role="progressbar" aria-label="Pasos completados" aria-valuemin={0} aria-valuemax={d.stepsTotal} aria-valuenow={d.stepsDone} className="h-1.5 overflow-hidden rounded-full bg-surface">
              <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
            </div>
          </div>
        )}
      </div>

      {blocked && <p className="px-4 pb-2 text-meta text-muted">Ya no estás en esa campaña: solo puedes descartarlo.</p>}
      {error && <p role="alert" className="px-4 pb-2 text-xs font-medium text-danger">{error}</p>}

      {/* Pie: «Descartar», discreto a la izquierda; «Seguir creando», la acción de la tarjeta, a la derecha */}
      <div className={`flex items-center justify-end gap-2 border-t border-line/60 bg-surface/30 px-3 py-2.5 ${confirming ? "flex-wrap" : ""}`}>
        {confirming ? (
          <>
            <span className="mr-auto px-1 text-sm text-fg">¿Descartarlo? No se puede deshacer.</span>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="rounded-md px-3 py-1.5 text-sm font-semibold text-muted hover:text-fg disabled:opacity-50">
              Cancelar
            </button>
            <button type="button" onClick={discard} disabled={busy} className="flex items-center gap-1.5 rounded-md border border-danger/60 px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50">
              {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} Sí, descartar
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setConfirming(true)} className="mr-auto flex min-h-9 shrink-0 items-center gap-1.5 rounded-md px-2 text-sm text-muted transition-colors hover:bg-danger/10 hover:text-danger">
              <Trash2 size={14} aria-hidden="true" /> Descartar
            </button>
            {!blocked && (
              <Link href={d.href} className="flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-line-strong bg-surface px-3 py-1.5 font-heading text-sm font-bold text-fg transition-colors hover:border-brand-soft hover:text-white">
                Seguir creando <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover/draft:translate-x-0.5" />
              </Link>
            )}
          </>
        )}
      </div>
    </article>
  );
}
