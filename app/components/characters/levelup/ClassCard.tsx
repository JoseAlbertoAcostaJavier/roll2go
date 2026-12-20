"use client";

import { Check, ChevronDown, Circle, ExternalLink, Lock, Minus } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { requirementsText } from "@/lib/rules/dnd2024/creation/progress";
import type { Ref } from "@/lib/rules/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { StepAnchor } from "../creator/CreatorSteps";
import { nameFromKey } from "../creator/ClassFeaturesSection";
import { ClassIcon } from "./steps/ClassStep";
import type { Slots } from "@/lib/rules/dnd2024/derive/spells";

/** Una fila de «Antes → después» del resumen. */
export type CompareRow = { label: string; before: string; after: string };

/** Espacios de conjuro en una línea: «1.º 4 · 2.º 3» (nivel y cuántos) y la Magia de pacto aparte; «—» sin ninguno. */
export function slotsText(slots: Slots): string {
  const levels = Object.entries(slots.levels).filter(([, n]) => n > 0).sort(([a], [b]) => Number(a) - Number(b)).map(([lvl, n]) => `${lvl}.º ${n}`);
  const parts = [
    ...(levels.length ? [levels.join(" · ")] : []),
    ...(slots.pact ? [`pacto ${slots.pact.count} de ${slots.pact.level}.º`] : []),
  ];
  return parts.length ? parts.join(", ") : "—";
}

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
  /** `die`: dado de golpe de la clase, para anticipar la media mientras no se eligen los PG. */
  hp: { before: number; after: number | null; die?: number };
  /** Otras filas de «Antes → después» (competencia, espacios de conjuro). */
  comparison?: CompareRow[];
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
      {/* Antes → después, siempre a la vista (auditoría UI/UX 30-11, LVL-05): lo que cambia ya, no solo al final */}
      <table className="w-full overflow-hidden rounded-lg border border-line bg-surface text-sm">
        <caption className="sr-only">Antes y después de subir de nivel</caption>
        <thead className="text-meta text-muted">
          <tr className="border-b border-line">
            <th scope="col" className="px-3 py-1.5 text-left font-semibold"><span className="sr-only">Dato</span></th>
            <th scope="col" className="px-2 py-1.5 text-right font-semibold">Antes</th>
            <th scope="col" className="px-3 py-1.5 text-right font-semibold">Después</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line tabular-nums">
          <tr>
            <th scope="row" className="px-3 py-2 text-left font-normal text-muted">Nivel</th>
            <td className="px-2 py-2 text-right text-muted">{level - 1}</td>
            <td className="px-3 py-2 text-right font-bold text-fg">{level}</td>
          </tr>
          <tr>
            <th scope="row" className="px-3 py-2 text-left font-normal text-muted">PG máximos</th>
            <td className="px-2 py-2 text-right text-muted">{hp.before}</td>
            <td className="px-3 py-2 text-right font-bold text-fg">
              {hp.after === null ? (
                <span className="font-normal text-muted">
                  {hp.die ? <>+d{hp.die} <span className="text-meta">(media {Math.floor(hp.die / 2) + 1})</span></> : "por elegir"}
                </span>
              ) : (
                <>{hp.after} <span className="text-meta font-semibold text-success">+{hp.after - hp.before}</span></>
              )}
            </td>
          </tr>
          {(props.comparison ?? []).map((r) => {
            const changed = r.before !== r.after;
            return (
              <tr key={r.label}>
                <th scope="row" className="px-3 py-2 text-left font-normal text-muted">{r.label}</th>
                <td className="px-2 py-2 text-right text-muted">{r.before}</td>
                <td className={`px-3 py-2 text-right ${changed ? "font-bold text-success" : "text-fg"}`}>{r.after}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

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
    <section aria-label={`Resumen de la subida: ${classLine}`} className="animate-rise rounded-xl border border-line bg-panel">
      <div className="border-b border-line p-5">{heading}</div>
      <div className="p-5">{body}</div>
    </section>
  );
}
