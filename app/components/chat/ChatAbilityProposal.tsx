"use client";

import { useState } from "react";
import { Check, CircleCheck } from "lucide-react";
import { ABILITIES, type Ability } from "@/lib/rules/types";
import { ABILITY_ABBR, fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import type { AbilityProposal } from "@/lib/rules/dnd2024/creation/abilityProposal";

/** Evento que escucha el creador para aplicar la propuesta al formulario. Si la acepta, llama a `preventDefault()`. */
export const APPLY_ABILITIES_EVENT = "assistant-apply-abilities";
/** Evento con el que la vista previa pide al creador sus valores actuales (los escribe en `detail`). */
export const CURRENT_ABILITIES_EVENT = "assistant-current-abilities";
export type CurrentAbilities = { method?: string; base?: Partial<Record<Ability, number | null>> };

const METHOD_NAMES: Record<string, string> = { standard: "matriz estándar", pointBuy: "compra de puntos", roll: "tiradas", manual: "valores a mano" };

const mod = (v: number) => fmtMod(Math.floor((v - 10) / 2));

/* Propuesta de características del asistente en el creador (imagen 106 de la propuesta). Primero la cuadrícula y
   «Aplicar distribución al personaje»; al pulsarlo, una vista previa de lo que cambia y la confirmación. Al confirmar,
   solo cambia el formulario del borrador (nada se guarda: el creador lo valida todo al guardar). */
export default function ChatAbilityProposal({ proposal }: { proposal: AbilityProposal }) {
  const [state, setState] = useState<"idle" | "preview" | "applied" | "unavailable">("idle");
  const [current, setCurrent] = useState<CurrentAbilities | null>(null);
  const top = new Set(proposal.priority.slice(0, 2));

  // Vista previa: pide al creador sus valores actuales para enseñar qué cambia (sin creador abierto, no hay nada que cambiar)
  function preview() {
    const detail: CurrentAbilities = {};
    window.dispatchEvent(new CustomEvent(CURRENT_ABILITIES_EVENT, { detail }));
    setCurrent(detail.base ? detail : null);
    setState(detail.base ? "preview" : "unavailable");
  }
  const changes = current?.base
    ? ABILITIES.filter((a) => current.base![a] !== proposal.base[a]).map((a) => `${ABILITY_ABBR[a]}: ${current.base![a] ?? "—"} → ${proposal.base[a]}`)
    : [];
  const methodChange = current?.method && current.method !== proposal.method
    ? `Método: ${METHOD_NAMES[current.method] ?? current.method} → ${METHOD_NAMES[proposal.method]}`
    : null;

  function confirm() {
    const event = new CustomEvent(APPLY_ABILITIES_EVENT, { detail: proposal, cancelable: true });
    // El creador la acepta con preventDefault(); si no hay creador abierto, no pasa nada
    const accepted = !window.dispatchEvent(event);
    setState(accepted ? "applied" : "unavailable");
  }

  return (
    <div className="mt-3 space-y-2.5" role="group" aria-label={`Reparto de características propuesto para ${proposal.className}`}>
      <dl className="grid grid-cols-3 gap-2">
        {ABILITIES.map((a) => (
          <div key={a} className="rounded-lg border border-line bg-panel px-2 py-2 text-center">
            <dt className="text-xs font-bold text-muted">{ABILITY_ABBR[a]}</dt>
            <dd className={`font-heading text-xl font-extrabold ${top.has(a) ? "text-brand-soft" : "text-fg"}`}>{proposal.base[a]}</dd>
            <dd className="text-xs text-muted">{mod(proposal.base[a])}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">Valores base, antes de los aumentos del trasfondo.</p>

      {state === "idle" && (
        <button
          type="button"
          onClick={preview}
          className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-brand/60 bg-brand/10 px-3 text-sm font-semibold text-fg transition-colors hover:bg-brand/20"
        >
          <CircleCheck size={16} className="text-brand-soft" aria-hidden="true" /> Aplicar distribución al personaje
        </button>
      )}
      {state === "preview" && (
        <div className="rounded-lg border border-line-strong bg-panel p-3 text-sm" aria-live="polite">
          <p className="font-semibold text-fg">Vista previa</p>
          {changes.length || methodChange ? (
            <ul className="mt-1 space-y-0.5 text-fg">
              {methodChange && <li>{methodChange}</li>}
              {changes.map((c) => <li key={c}>{c}</li>)}
            </ul>
          ) : (
            <p className="mt-0.5 text-fg">El borrador ya tiene estos valores.</p>
          )}
          <p className="mt-1.5 text-muted">Solo cambia el borrador: no se guarda nada hasta que guardes el personaje.</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button type="button" autoFocus onClick={confirm} className="flex min-h-9 items-center gap-1.5 rounded-md bg-brand px-3 font-semibold text-white hover:bg-brand-hover">
              <Check size={15} aria-hidden="true" /> Confirmar
            </button>
            <button type="button" onClick={() => setState("idle")} className="min-h-9 rounded-md border border-line px-3 hover:border-brand">
              Cancelar
            </button>
          </div>
        </div>
      )}
      {state === "applied" && (
        <p className="flex items-center gap-1.5 text-sm font-semibold text-success" role="status">
          <Check size={16} aria-hidden="true" /> Aplicado al borrador (sin guardar)
        </p>
      )}
      {state === "unavailable" && (
        <p className="text-sm text-muted" role="status">Abre el creador de este personaje para aplicarlo.</p>
      )}
    </div>
  );
}
