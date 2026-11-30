"use client";

import { useEffect, useId, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react";
import { REF_KIND_LABELS, type ChatRef } from "@/lib/shared/references";
import { refCountLabel, type RefDetail } from "@/lib/shared/assistantPanel";
import { HELP_ROUTES } from "@/lib/shared/help/routes";
import { useRefPreview } from "./ChatRefLink";
import { RefIcon } from "./refIcons";

/* Lo que va bajo una respuesta del asistente:
   - Referencias al compendio (rediseño, sección 7): por defecto solo el recuento («3 referencias del compendio»); al
     desplegarlo, filas compactas con icono, nombre y «Conjuro de nivel 1 · XPHB». Cada fila abre la vista previa (o la
     página, si la tiene). Los detalles se piden al desplegar a /api/chat/ref-details, que vuelve a comprobar el acceso a
     cada libro (si ya no puede usarlo, la fila se queda sin detalle).
   - Páginas de Roll2Go (respuestas de ayuda): tarjeta de navegación con su descripción del registro de rutas
     verificadas y «Referencia: <artículo de ayuda>». */

const MAX_ROWS = 8;
const descriptionOf = (href: string | null) => Object.values(HELP_ROUTES).find((r) => r.href === href)?.description ?? "";

export default function ChatRefCards({ refs, campaignId }: { refs: ChatRef[]; campaignId?: string }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  // Como mucho tres tarjetas de navegación: las primeras son las que nombra la respuesta
  const pages = refs.filter((r) => r.kind === "page" && r.href).slice(0, 3);
  const entries = refs.filter((r) => r.kind !== "page").slice(0, MAX_ROWS);
  const details = useRefDetails(open ? entries : [], campaignId);
  const sources = [...new Set(pages.map((p) => p.book).filter(Boolean))];
  if (!pages.length && !entries.length) return null;
  return (
    <div className="mt-3 space-y-2">
      {pages.map((p) => (
        <Link
          key={p.href}
          href={p.href!}
          className="group flex items-center gap-3 rounded-lg border border-line bg-surface px-3 py-2 transition-colors hover:border-brand-soft/60 focus-visible:outline-2 focus-visible:outline-brand-soft"
        >
          <ArrowRight size={16} className="shrink-0 text-brand-soft" aria-hidden="true" />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold text-fg">Ir a {p.name}</span>
            {descriptionOf(p.href) && <span className="block text-xs text-muted">{descriptionOf(p.href)}</span>}
          </span>
          <ArrowRight size={14} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden="true" />
        </Link>
      ))}
      {sources.length > 0 && <p className="text-xs text-muted">Referencia: {sources.join(" · ")}</p>}
      {entries.length > 0 && (
        <div>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls={listId}
            className="flex min-h-8 items-center gap-1.5 rounded-md text-xs font-semibold text-muted transition-colors hover:text-fg focus-visible:outline-2 focus-visible:outline-brand-soft"
          >
            <BookOpen size={14} aria-hidden="true" /> {refCountLabel(entries.length)}
            <ChevronDown size={14} className={`transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {open && (
            <ul id={listId} className="mt-1 animate-fade-in divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface motion-reduce:animate-none">
              {entries.map((r) => (
                <li key={`${r.book}:${r.key}`}>
                  <RefRow refInfo={r} detail={details.get(`${r.book}:${r.key}`)} campaignId={campaignId} />
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function RefRow({ refInfo, detail, campaignId }: { refInfo: ChatRef; detail?: RefDetail; campaignId?: string }) {
  const preview = useRefPreview(refInfo, campaignId);
  const body = (
    <>
      <RefIcon kind={refInfo.kind} size={15} className="shrink-0 text-brand-soft" />
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-fg">{refInfo.name}</span>
      <span className="shrink-0 text-xs text-muted">{detail?.detail ?? REF_KIND_LABELS[refInfo.kind] ?? "Entrada"}</span>
    </>
  );
  const cls = "flex min-h-10 w-full items-center gap-2.5 px-3 py-1.5 text-left transition-colors hover:bg-panel-raised focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-soft";
  if (refInfo.href) return <Link href={refInfo.href} className={cls}>{body}</Link>;
  return (
    <>
      <button type="button" onClick={preview.open} className={cls} aria-haspopup="dialog">{body}</button>
      {preview.dialog}
    </>
  );
}

// Detalles de las tarjetas, pedidos una vez por respuesta
function useRefDetails(refs: ChatRef[], campaignId?: string): Map<string, RefDetail> {
  const ask = JSON.stringify({ refs: refs.map((r) => ({ book: r.book, key: r.key, kind: r.kind })), ...(campaignId ? { campaign: campaignId } : {}) });
  const [got, setGot] = useState<{ ask: string; map: Map<string, RefDetail> } | null>(null);
  useEffect(() => {
    if (!refs.length) return;
    let alive = true;
    fetch("/api/chat/ref-details", { method: "POST", headers: { "Content-Type": "application/json" }, body: ask })
      .then((r) => (r.ok ? (r.json() as Promise<{ details: RefDetail[] }>) : { details: [] }))
      .then((d) => alive && setGot({ ask, map: new Map(d.details.map((x) => [`${x.book}:${x.key}`, x])) }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `ask` resume las referencias y la campaña
  }, [ask]);
  return got?.ask === ask ? got.map : new Map();
}
