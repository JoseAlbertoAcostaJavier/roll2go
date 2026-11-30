"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import Dialog from "@/app/components/ui/Dialog";
import Bbcode from "@/app/components/ui/Bbcode";
import TextSkeleton from "@/app/components/ui/TextSkeleton";
import { REF_KIND_LABELS, type ChatRef } from "@/lib/shared/references";
import { spellSchoolName } from "@/lib/rules/dnd2024/spells/spellTextClient";
import type { ClassData, SpellData } from "@/lib/rules/types";
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { RefIcon } from "./refIcons";
import { Dist } from "@/app/components/ui/DistanceUnit";

type Entry = { name: string; nameEs?: string | null; bookName?: string; description?: string; descriptionEs?: string; data?: unknown };

const linkClass =
  "inline-flex items-baseline gap-1 rounded-sm font-medium text-brand-soft underline decoration-brand-soft/30 underline-offset-3 hover:decoration-brand-soft focus-visible:outline-2 focus-visible:outline-brand-soft";

/* Referencia al compendio dentro de una respuesta del asistente (fase 4; imagen 103 de la propuesta): icono del tipo y
   nombre. Con página propia (especies y clases), un enlace; si no, un botón que abre la vista previa. La vista previa
   pide la entrada a /api/rules/entries, que vuelve a comprobar en cada petición que el usuario puede usar ese libro
   (AC-14): si ya no puede, no se muestra. */
export default function ChatRefLink({ text, refInfo, campaignId }: { text: string; refInfo: ChatRef; campaignId?: string }) {
  const preview = useRefPreview(refInfo, campaignId);
  const kind = REF_KIND_LABELS[refInfo.kind] ?? "Entrada";
  const icon = <RefIcon kind={refInfo.kind} size={13} className="relative top-0.5 shrink-0 self-center" />;

  if (refInfo.href) {
    return (
      <Link href={refInfo.href} className={linkClass} title={`${kind}: ${refInfo.name}`}>
        {icon}
        {text}
      </Link>
    );
  }
  return (
    <>
      <button type="button" onClick={preview.open} className={linkClass} aria-haspopup="dialog" title={`${kind}: ${refInfo.name}`}>
        {icon}
        {text}
      </button>
      {preview.dialog}
    </>
  );
}

/** Vista previa de una referencia (la usan la referencia en línea y su tarjeta). */
export function useRefPreview(refInfo: ChatRef, campaignId?: string) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const [state, setState] = useState<{ entry?: Entry; error?: string } | null>(null);

  async function open(e: React.MouseEvent<HTMLElement>) {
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

  const dialog = state && (
    <Dialog title={state.entry ? state.entry.nameEs || state.entry.name : refInfo.name} onClose={close} opener={opener}>
      <RefPreviewBody refInfo={refInfo} state={state} />
      <div className="mt-5 flex flex-wrap justify-end gap-2">
        {refInfo.href && (
          <Link href={refInfo.href} onClick={close} className="flex items-center gap-1.5 rounded-md border border-line px-4 py-2 text-sm font-semibold hover:border-brand">
            <ExternalLink size={15} aria-hidden="true" /> Ver en el compendio
          </Link>
        )}
        <button type="button" onClick={close} className="rounded-md border border-line px-4 py-2 text-sm font-semibold hover:border-brand">
          Cerrar
        </button>
      </div>
    </Dialog>
  );
  return { open, dialog };
}

function RefPreviewBody({ refInfo, state }: { refInfo: ChatRef; state: { entry?: Entry; error?: string } }) {
  const kind = REF_KIND_LABELS[refInfo.kind] ?? "Entrada";
  if (state.error) {
    return (
      <>
        <p className="-mt-2 mb-3 text-sm text-muted">{kind}</p>
        <p className="text-sm text-danger" role="alert">{state.error}</p>
      </>
    );
  }
  if (!state.entry) return <TextSkeleton label="Cargando la entrada…" />;
  const e = state.entry;
  const spell = refInfo.kind === "spell" ? (e.data as SpellData | null) : null;
  const klass = refInfo.kind === "class" ? (e.data as ClassData | null) : null;
  const description = e.descriptionEs || e.description || "";
  return (
    <>
      <p className="-mt-2 mb-3 text-sm text-muted">
        {spell ? `${spell.level === 0 ? "Truco" : `Conjuro de nivel ${spell.level}`} · ${spellSchoolName(spell.school)}` : kind}
      </p>
      {spell && (
        <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-line py-3 text-sm">
          <Field label="Lanzamiento" value={spell.time} />
          <Field label="Alcance" value={spell.range} />
          <Field label="Duración" value={spell.duration} />
          <Field label="Concentración" value={spell.concentration ? "Sí" : "No"} />
        </dl>
      )}
      {klass && (
        <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-2 border-y border-line py-3 text-sm">
          <Field label="Característica principal" value={(klass.primaryAbility ?? []).map((a) => ABILITY_NAMES[a]).join(" o ")} />
          <Field label="Dado de golpe" value={klass.hitDie ? `d${klass.hitDie}` : ""} />
        </dl>
      )}
      {description ? <Bbcode source={description} className="text-sm" /> : <p className="text-sm text-muted">Sin descripción.</p>}
      {e.bookName && <p className="mt-3 text-xs text-muted">{e.bookName}</p>}
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <div className="min-w-0">
      <dt className="text-muted">{label}</dt>
      <dd className="font-semibold text-fg"><Dist>{value}</Dist></dd>
    </div>
  );
}
