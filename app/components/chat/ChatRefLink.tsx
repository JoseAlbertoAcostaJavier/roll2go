"use client";

import { useState } from "react";
import Link from "next/link";
import Dialog from "@/app/components/ui/Dialog";
import Bbcode from "@/app/components/ui/Bbcode";
import TextSkeleton from "@/app/components/ui/TextSkeleton";
import { REF_KIND_LABELS, type ChatRef } from "@/lib/shared/references";

type Entry = { name: string; nameEs?: string | null; description?: string; descriptionEs?: string };

const linkClass =
  "rounded-sm font-semibold text-brand-soft underline decoration-brand-soft/40 underline-offset-2 hover:decoration-brand-soft focus-visible:outline-2 focus-visible:outline-brand-soft";

/* Referencia al compendio dentro de una respuesta del asistente (fase 4). Con página propia (especies y clases), un
   enlace; si no, un botón que abre la vista previa. La vista previa pide la entrada a /api/rules/entries, que vuelve a
   comprobar en cada petición que el usuario puede usar ese libro (AC-14): si ya no puede, no se muestra. */
export default function ChatRefLink({ text, refInfo, campaignId }: { text: string; refInfo: ChatRef; campaignId?: string }) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [state, setState] = useState<{ entry?: Entry; error?: string } | null>(null);
  const kind = REF_KIND_LABELS[refInfo.kind] ?? "Entrada";

  if (refInfo.href) {
    return (
      <Link href={refInfo.href} className={linkClass} title={`${kind}: ${refInfo.name}`}>
        {text}
      </Link>
    );
  }

  async function open(e: React.MouseEvent<HTMLButtonElement>) {
    setOpener(e.currentTarget);
    setState({});
    try {
      const url = `/api/rules/entries/${encodeURIComponent(refInfo.book)}/${encodeURIComponent(refInfo.key)}${
        campaignId ? `?campaign=${encodeURIComponent(campaignId)}` : ""
      }`;
      const res = await fetch(url);
      if (res.status === 401) return setState({ error: "Inicia sesión para ver esta entrada." });
      if (!res.ok) return setState({ error: "Esta entrada no está disponible." });
      const data = (await res.json()) as { entry: Entry };
      setState({ entry: data.entry });
    } catch {
      setState({ error: "No se pudo cargar la entrada." });
    }
  }

  const close = () => {
    setState(null);
    setOpener(null);
  };
  const description = state?.entry ? state.entry.descriptionEs || state.entry.description || "" : "";

  return (
    <>
      <button type="button" onClick={open} className={linkClass} aria-haspopup="dialog" title={`${kind}: ${refInfo.name}`}>
        {text}
      </button>
      {state && (
        <Dialog title={state.entry ? state.entry.nameEs || state.entry.name : refInfo.name} onClose={close} opener={opener}>
          <p className="-mt-2 mb-3 text-sm text-muted">{kind}</p>
          {state.error ? (
            <p className="text-sm text-danger" role="alert">{state.error}</p>
          ) : !state.entry ? (
            <TextSkeleton label="Cargando la entrada…" />
          ) : description ? (
            <Bbcode source={description} className="text-sm" />
          ) : (
            <p className="text-sm text-muted">Sin descripción.</p>
          )}
          <div className="mt-5 flex justify-end">
            <button type="button" onClick={close} className="rounded-md border border-line px-4 py-2 text-sm font-semibold hover:border-brand">
              Cerrar
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
