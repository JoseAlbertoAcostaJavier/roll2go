"use client";

import { Check, ChevronDown, Circle, ExternalLink, Lock, Minus } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { requirementsText } from "@/lib/rules/dnd2024/creation/progress";
import type { Ref } from "@/lib/rules/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { StepAnchor } from "../creator/CreatorSteps";
import { nameFromKey } from "../creator/ClassFeaturesSection";
import { ClassIcon } from "./steps/ClassStep";

/** Estado de una elección en el resumen: hecha, por hacer, opcional o bloqueada hasta completar las anteriores. */
export type ChoiceState = "done" | "pending" | "optional" | "locked";

export type SummaryChoice = { id: string; label: string; state: ChoiceState; /** «1/2» en las que se cuentan. */ detail?: string };

const STATE_TEXT: Record<ChoiceState, string> = {
  done: "completa", pending: "pendiente", optional: "opcional", locked: "bloqueada hasta completar las anteriores",
};

function StateIcon({ state }: { state: ChoiceState }) {
  if (state === "done") return <Check size={14} strokeWidth={3} aria-hidden="true" className="shrink-0 text-success" />;
  if (state === "locked") return <Lock size={13} aria-hidden="true" className="shrink-0 text-muted" />;
  if (state === "optional") return <Minus size={14} aria-hidden="true" className="shrink-0 text-muted" />;
  return <Circle size={12} aria-hidden="true" className="shrink-0 text-muted" />;
}

/* Resumen vivo de la subida: clase y nivel, PG máximos, rasgos que gana, elecciones con su estado (cada una lleva a su
   paso) y el avance. La información completa de la clase queda en su página del catálogo. En escritorio es una columna
   fija; en móvil, un panel plegable encima de los pasos (como el resumen del creador). */
export default function ClassCard(props: {
  classEntry: CatalogEntry;
  classLevel: number;
  /** Nivel total que alcanza. */
  level: number;
  hp: { before: number; after: number | null };
  features: Ref[];
  entry: (r: Ref) => CatalogEntry | null | undefined;
  choices: SummaryChoice[];
  progress: { done: number; total: number };
  onGo: (id: string) => void;
  /** Página de la clase en el catálogo. */
  classHref: string;
  collapsible?: boolean;
}) {
  const { classEntry, classLevel, level, hp, choices, progress } = props;
  const name = classEntry.nameEs ?? classEntry.name;
  const missing = choices.filter((c) => c.state === "pending" || c.state === "locked").length + (hp.after === null ? 1 : 0);
  const classLine = classLevel > 1 ? `${name} ${classLevel - 1} → ${classLevel}` : `${name} 1 (nueva clase)`;

  const heading = (
    <span className="flex min-w-0 items-center gap-3">
      <ClassIcon entry={classEntry} size={44} />
      <span className="min-w-0">
        <span className="block truncate font-heading text-lg font-extrabold text-fg">{classLine}</span>
        <span className="block truncate text-sm text-muted">Nivel de personaje {level - 1} → {level}</span>
      </span>
    </span>
  );

  const body = (
    <div className="space-y-5">
      <dl className="flex items-baseline justify-between gap-3 rounded-lg border border-line bg-surface px-3 py-2.5">
        <dt className="text-sm text-muted">PG máximos</dt>
        <dd className="font-heading text-lg font-extrabold text-fg">
          {hp.after === null ? (
            <>{hp.before} <span className="font-sans text-sm font-normal text-muted">· aumento por elegir</span></>
          ) : (
            <>{hp.before} → {hp.after} <span className="font-sans text-sm font-semibold text-muted">(+{hp.after - hp.before})</span></>
          )}
        </dd>
      </dl>

      <div>
        <h3 className="mb-1.5 text-sm font-semibold text-fg">Qué ganas en este nivel</h3>
        {props.features.length ? (
          <ul className="space-y-1 text-sm text-muted">
            {props.features.map((r) => {
              const e = props.entry(r);
              return <li key={refKey(r)} className="truncate">{e ? (e.nameEs ?? e.name) : nameFromKey(r.key)}</li>;
            })}
          </ul>
        ) : <p className="text-sm text-muted">Ningún rasgo de clase nuevo.</p>}
      </div>

      {choices.length > 0 && (
        <div>
          <h3 className="mb-1.5 text-sm font-semibold text-fg">Elecciones</h3>
          <ul className="space-y-0.5">
            {choices.map((c) => {
              const inner = (
                <>
                  <StateIcon state={c.state} />
                  <span className={`min-w-0 flex-1 truncate ${c.state === "done" ? "text-fg" : "text-muted"}`}>{c.label}</span>
                  {c.state === "optional" ? <span className="text-meta text-muted">Opcional</span>
                    : c.detail && <span className={`text-meta font-semibold ${c.state === "done" ? "text-success" : "text-muted"}`}>{c.detail}</span>}
                  <span className="sr-only">({STATE_TEXT[c.state]})</span>
                </>
              );
              const shape = "flex items-center gap-2 rounded-md px-1.5 py-1 text-sm";
              return (
                <li key={c.id}>
                  {c.state === "locked" ? (
                    <span className={`${shape} opacity-70`} title="Completa antes los pasos anteriores">{inner}</span>
                  ) : (
                    <StepAnchor href={`#${c.id}`} onGo={() => props.onGo(c.id)} className={`${shape} hover:bg-surface`}>{inner}</StepAnchor>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div>
        <p className="mb-1.5 text-sm text-muted">{requirementsText(progress, missing)}</p>
        <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-surface">
          <span
            className={`block h-full rounded-full transition-[width] duration-300 ${missing === 0 ? "bg-success" : "bg-line-strong"}`}
            style={{ width: `${progress.total ? (Math.min(progress.done, progress.total) / progress.total) * 100 : 100}%` }}
          />
        </span>
      </div>

      <a
        href={props.classHref}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline"
      >
        Información de la clase <ExternalLink size={14} aria-hidden="true" />
        <span className="sr-only">(se abre en otra pestaña)</span>
      </a>
    </div>
  );

  if (props.collapsible) {
    return (
      <details className="group/card rounded-xl border border-line bg-panel">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0">
            {heading}
            <span className="mt-1 block truncate pl-14 text-meta text-muted">{requirementsText(progress, missing)}</span>
          </span>
          <ChevronDown size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open/card:rotate-180" />
        </summary>
        <div className="border-t border-line p-4">{body}</div>
      </details>
    );
  }
  return (
    <section aria-label={`Resumen de la subida: ${classLine}`} className="animate-fade-up rounded-xl border border-line bg-panel">
      <div className="border-b border-line p-5">{heading}</div>
      <div className="p-5">{body}</div>
    </section>
  );
}
