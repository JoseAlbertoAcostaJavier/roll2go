"use client";

import { useState } from "react";
import { Check, ChevronDown, Lock, Plus } from "lucide-react";
import type { multiclassRequirementRows } from "@/lib/rules/dnd2024/levels/pendingChoices";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import RoundIcon from "@/app/components/ui/RoundIcon";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";

export type ClassChoice = {
  key: string;
  entry: CatalogEntry;
  /** Nivel en la clase tras subir (1 = clase nueva). */
  nextLevel: number;
  /** Motivo por el que no puede entrar (requisito de multiclase); null si puede. */
  blocked: string | null;
  /** Requisito de multiclase de la clase frente a las puntuaciones actuales (solo en las clases nuevas). */
  requirements?: ReturnType<typeof multiclassRequirementRows>;
};

export function ClassIcon({ entry, size = 28 }: { entry: CatalogEntry | undefined; size?: number }) {
  const id = entry ? entry.identifier || bareName(entry.ref.key) : null;
  return <RoundIcon kind="class" id={id} label={entry ? (entry.nameEs ?? entry.name) : ""} size={size} />;
}

/* Paso 1: subir en una clase que ya tiene o entrar en otra (multiclase). Las que no cumplen el requisito salen
   desactivadas con el motivo. */
export default function ClassStep({ options, value, onChange }: {
  options: ClassChoice[];
  value: string;
  onChange: (key: string) => void;
}) {
  const owned = options.filter((o) => o.nextLevel > 1);
  const others = options.filter((o) => o.nextLevel === 1);
  const group = (title: string, list: ClassChoice[], hint?: string) => list.length > 0 && (
    <fieldset className="min-w-0">
      <legend className="font-heading text-base font-bold text-fg">{title}</legend>
      {hint && <p className="mt-1 text-sm text-muted">{hint}</p>}
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
      {list.map((o) => {
        const selected = o.key === value;
        return (
          <label
            key={o.key}
            className={`flex items-center gap-3 rounded-xl border p-3 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
              o.blocked ? "cursor-not-allowed border-line opacity-60"
                : selected ? "cursor-pointer border-brand bg-brand/10" : "cursor-pointer border-line bg-surface/40 hover:border-line-strong hover:bg-surface"
            }`}
          >
            <input
              type="radio"
              name="level-up-class"
              value={o.key}
              aria-label={o.entry.nameEs ?? o.entry.name}
              aria-describedby={o.blocked ? `blocked-${o.entry.ref.key.replace(/[^a-z0-9]+/gi, "-")}` : undefined}
              checked={selected}
              disabled={!!o.blocked}
              onChange={() => onChange(o.key)}
              className="sr-only"
            />
            <ClassIcon entry={o.entry} size={44} />
            <span className="min-w-0 flex-1">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="truncate font-heading text-sm font-bold text-fg">{o.entry.nameEs ?? o.entry.name}</span>
                {!o.entry.nameEs && <UntranslatedTag />}
              </span>
              <span className="block text-meta text-muted">
                {o.nextLevel > 1 ? `Nivel ${o.nextLevel - 1} → ${o.nextLevel}` : "Nivel 1"}
              </span>
              {o.requirements && (
                <span className="mt-0.5 block text-meta text-muted">
                  {o.requirements.items.map((r, i) => (
                    <span key={r.ability}>
                      {i > 0 && (o.requirements!.any ? " o " : " y ")}
                      <span className={r.ok ? "text-fg" : undefined}>{r.label} {r.score}/{r.need}</span>
                    </span>
                  ))}
                </span>
              )}
              {o.blocked && (
                <span id={`blocked-${o.entry.ref.key.replace(/[^a-z0-9]+/gi, "-")}`} className="mt-0.5 flex items-center gap-1 text-meta text-muted">
                  <Lock size={12} aria-hidden="true" className="shrink-0" /> {o.blocked}
                </span>
              )}
            </span>
            {selected && <Check size={16} strokeWidth={3} aria-hidden="true" className="shrink-0 text-brand-soft" />}
          </label>
        );
      })}
      </div>
    </fieldset>
  );

  // La multiclase es la excepción: plegada salvo que ya haya una clase nueva elegida o no haya clase propia que subir.
  // Abierta, primero las que se pueden coger; las que no cumplen el requisito, en un desplegable aparte
  // (auditoría UI/UX 30-11, LVL-01: eran 27 tarjetas siempre visibles).
  const pickedOther = others.some((o) => o.key === value);
  const [showMulti, setShowMulti] = useState(pickedOther || owned.length === 0);
  const eligible = others.filter((o) => !o.blocked);
  const blocked = others.filter((o) => o.blocked);
  const multiHint =
    "Empiezas la nueva clase en su nivel 1 y conservas lo que ya tienes. Necesitas 13 o más en la característica principal de cada una de tus clases y de la nueva.";

  return (
    <div className="space-y-6">
      {group("Continuar con tu clase actual", owned)}
      {others.length > 0 && owned.length > 0 && !showMulti && (
        <button
          type="button"
          onClick={() => setShowMulti(true)}
          aria-expanded={false}
          className="inline-flex min-h-11 items-center gap-2 rounded-md border border-line-strong px-4 text-sm font-semibold text-fg transition-colors hover:bg-surface"
        >
          <Plus size={16} aria-hidden="true" /> Añadir otra clase (multiclase)
          <span className="font-normal text-muted">· {eligible.length} {eligible.length === 1 ? "disponible" : "disponibles"}</span>
        </button>
      )}
      {showMulti && (
        <>
          {eligible.length > 0
            ? group("Añadir una nueva clase (multiclase)", eligible, multiHint)
            : (
              <div>
                <p className="font-heading text-base font-bold text-fg">Añadir una nueva clase (multiclase)</p>
                <p className="mt-1 text-sm text-muted">Ahora mismo no cumples el requisito de ninguna otra clase. {multiHint}</p>
              </div>
            )}
          {blocked.length > 0 && (
            <details className="group">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-semibold text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
                <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                Clases cuyo requisito no cumples ({blocked.length})
              </summary>
              <div className="mt-2">{group("No disponibles", blocked)}</div>
            </details>
          )}
        </>
      )}
    </div>
  );
}
