"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, LoaderCircle, Map as MapIcon, Trash2 } from "lucide-react";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { classGlyphSrc } from "@/lib/utils/icons";
import { initialsOf } from "@/lib/utils/initials";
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

/* Tarjeta de un personaje a medio crear: misma forma que la de un personaje, con la marca «Borrador», cuánto lleva y
   las dos acciones: seguir creándolo o descartarlo (con confirmación). */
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
    <article className="group/draft flex animate-fade-up flex-col gap-3 rounded-xl border border-dashed border-line-strong bg-panel/60 p-4">
      <div className="flex gap-4">
        <div aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-linear-to-br from-line/60 to-surface text-lg font-bold text-muted">
          {d.classIcon ? <MaskIcon src={classGlyphSrc(d.classIcon)} size={36} className="opacity-60" /> : initialsOf(d.name || "?")}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="min-w-0 truncate font-heading text-lg font-extrabold text-fg">{d.name || "Sin nombre"}</h3>
            <span className="rounded-full border border-line-strong px-2 py-0.5 text-xs font-bold text-muted">Borrador</span>
          </div>
          <p className="truncate text-sm text-muted">{d.line || "Aún sin especie ni clase"}</p>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-meta text-muted">
            <span>{d.systemName}</span>
            {d.campaign && (
              <span className="flex min-w-0 items-center gap-1">
                <MapIcon size={12} aria-hidden="true" />
                <span className="truncate">{d.campaign.name}</span>
              </span>
            )}
            <span aria-hidden="true">·</span>
            {/* El «hace X» depende del reloj: puede cambiar entre el servidor y el navegador */}
            <time dateTime={d.updatedAt} suppressHydrationWarning>Guardado {timeAgo(d.updatedAt)}</time>
          </p>
        </div>
      </div>

      {d.stepsTotal > 0 && (
        <div>
          <p className="mb-1 flex justify-between text-meta text-muted">
            <span>Creación pendiente de completar</span>
            <span>{d.stepsDone} de {d.stepsTotal} pasos</span>
          </p>
          <div role="progressbar" aria-label="Pasos completados" aria-valuemin={0} aria-valuemax={d.stepsTotal} aria-valuenow={d.stepsDone} className="h-1.5 overflow-hidden rounded-full bg-surface">
            <div className="h-full rounded-full bg-muted" style={{ width: `${pct}%` }} />
          </div>
        </div>
      )}

      {blocked && <p className="text-meta text-muted">Ya no estás en esa campaña: solo puedes descartarlo.</p>}
      {error && <p role="alert" className="text-xs font-medium text-danger">{error}</p>}

      {/* «Seguir creando» es la acción de la tarjeta (botón con borde, a la derecha); «Descartar», un texto discreto */}
      <div className="mt-auto flex flex-wrap items-center justify-end gap-2">
        {confirming ? (
          <>
            <span className="mr-auto text-sm text-fg">¿Descartar este borrador? No se puede deshacer.</span>
            <button type="button" onClick={() => setConfirming(false)} disabled={busy} className="rounded-md px-3 py-1.5 text-sm font-semibold text-muted hover:text-fg disabled:opacity-50">
              Cancelar
            </button>
            <button type="button" onClick={discard} disabled={busy} className="flex items-center gap-1.5 rounded-md border border-danger/60 px-3 py-1.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/10 disabled:opacity-50">
              {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} Sí, descartar
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setConfirming(true)} className="mr-auto flex min-h-10 items-center gap-1.5 rounded-md px-2 text-sm text-muted transition-colors hover:text-fg">
              <Trash2 size={14} aria-hidden="true" /> Descartar
            </button>
            {!blocked && (
              <Link href={d.href} className="flex min-h-10 items-center gap-2 rounded-md border border-line-strong bg-surface px-4 py-2 font-heading text-sm font-bold text-fg transition-colors hover:border-fg">
                Seguir creando <ArrowRight size={16} aria-hidden="true" className="transition-transform group-hover/draft:translate-x-0.5" />
              </Link>
            )}
          </>
        )}
      </div>
    </article>
  );
}
