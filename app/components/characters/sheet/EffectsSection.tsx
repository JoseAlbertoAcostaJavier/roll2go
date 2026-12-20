"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Minus, Plus } from "lucide-react";
import { field, secondaryButtonSm } from "@/app/components/ui/formStyles";
import { Dist } from "@/app/components/ui/DistanceUnit";
import { EFFECT_TARGET_NAMES, type EffectRow } from "@/lib/rules/dnd2024/derive/effects";
import { CUSTOM_LIMITS } from "@/lib/rules/dnd2024/sheet/custom";
import { EFFECT_TARGETS, type EffectTarget } from "@/lib/rules/dnd2024/sheet/sheet";
import { customOp } from "./OrderedSection";
import { hitArea, SectionBar, switchThumb, switchTrack } from "./statUi";
import { useShownFor } from "./SheetTabContext";

const GRID = "grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm sm:grid-cols-[auto_minmax(0,1fr)_5.5rem_minmax(0,14rem)_1.5rem]";

/* Sección «Efectos», como la de la hoja de Roll20: Furia, Escudo y demás se encienden con su interruptor y cuentan en los
   números de la ficha; los que siempre están (Defensa sin armadura, un anillo de protección) salen encendidos y fijos. El
   «+» crea un efecto propio (la Bendición de un compañero, una maldición). */
export default function EffectsSection({ characterId, isOwner, rows, showFor }: {
  characterId: string; isOwner: boolean; rows: EffectRow[];
  showFor: { param: string; values: readonly string[]; known?: readonly string[] };
}) {
  const router = useRouter();
  const visible = useShownFor(showFor);
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // Valor pulsado mientras llega la ficha recalculada
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  const [seen, setSeen] = useState(rows);
  if (seen !== rows) {
    setSeen(rows);
    setPressed({});
  }

  async function save(op: object) {
    setBusy(true);
    const message = await customOp(characterId, op);
    setBusy(false);
    setError(message ?? "");
    if (message) setPressed({});
    else router.refresh();
    return !message;
  }

  return (
    <section data-search-group aria-label="Efectos" className={`animate-rise ${visible ? "" : "hidden print:block"}`}>
      <SectionBar title="Efectos">
        <span className="hidden gap-3 sm:flex"><span className="w-[5.5rem]">Mod.</span><span className="w-[14rem]">Afecta a</span></span>
        {!isOwner ? <span className="w-6" /> : (
          <button
            type="button" aria-label="Añadir a Efectos" title="Añadir" aria-expanded={adding} onClick={() => setAdding((a) => !a)}
            className={`${hitArea} flex w-6 justify-center rounded-md py-0.5 text-muted transition-colors hover:text-fg print:hidden`}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        )}
      </SectionBar>
      {adding && <EffectForm busy={busy} onClose={() => setAdding(false)} onSave={async (op) => { if (await save(op)) setAdding(false); }} />}
      {error && <p role="alert" className="mt-1 px-3 text-xs text-danger">{error}</p>}
      {rows.length === 0 && !adding && <p className="px-3 py-3 text-sm text-muted">Sin efectos.</p>}
      <ul className="divide-y divide-line">
        {rows.map((r) => {
          const on = pressed[r.key] ?? r.active;
          const fixed = r.kind === "passive" || !isOwner;
          return (
            <li key={r.key} data-search={`${r.name} ${r.affects.join(" ")}`} className={`${GRID} ${on ? "" : "print:hidden"}`}>
              <label
                title={r.kind === "passive" ? "Siempre activo" : on ? "Activo: pulsa para terminarlo" : "Activar"}
                className={`${switchTrack} after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] print:hidden`}
              >
                <input
                  type="checkbox" className="peer sr-only" checked={on} disabled={fixed || busy} aria-label={`Efecto ${r.name}`}
                  onChange={() => {
                    setPressed({ ...pressed, [r.key]: !on });
                    void save({ op: "effectActive", id: r.id, active: !on });
                  }}
                />
                <span aria-hidden="true" className={switchThumb} />
              </label>
              <span className="font-semibold text-fg">{r.name}</span>
              <span className="font-heading font-bold text-fg"><Dist>{r.mod || "—"}</Dist></span>
              <span className="col-start-2 col-end-4 text-muted sm:col-auto">{r.affects.join(", ") || "—"}</span>
              {r.kind === "custom" && isOwner && (
                <button
                  type="button" aria-label={`Borrar ${r.name}`} title="Borrar" disabled={busy} onClick={() => void save({ op: "removeEffect", id: r.id })}
                  className="col-start-3 row-start-2 flex size-6 items-center justify-center justify-self-end rounded-full border border-danger text-danger transition-colors hover:bg-danger/15 sm:col-auto sm:row-auto print:hidden"
                >
                  <Minus size={14} aria-hidden="true" />
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EffectForm({ busy, onSave, onClose }: { busy: boolean; onSave: (op: object) => Promise<void>; onClose: () => void }) {
  const [name, setName] = useState("");
  const [mod, setMod] = useState("1");
  const [affects, setAffects] = useState<EffectTarget[]>([]);
  const input = `${field} mt-1 py-1.5! text-sm`;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void onSave({ op: "addEffect", name, mod: Number(mod), affects });
      }}
      className="mt-2 animate-fade-in space-y-3 rounded-md border border-line bg-surface/40 p-3 print:hidden"
    >
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_7rem]">
        <label className="text-xs font-semibold text-muted">Nombre
          <input autoFocus required maxLength={CUSTOM_LIMITS.name} value={name} onChange={(e) => setName(e.target.value)} className={input} />
        </label>
        <label className="text-xs font-semibold text-muted">Modificador
          <input type="number" required min={-CUSTOM_LIMITS.effectMod} max={CUSTOM_LIMITS.effectMod} value={mod} onChange={(e) => setMod(e.target.value)} className={input} />
        </label>
      </div>
      <fieldset>
        <legend className="mb-1 text-xs font-semibold text-muted">Afecta a (la velocidad, en pies)</legend>
        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
          {EFFECT_TARGETS.map((t) => (
            <label key={t} className="flex cursor-pointer items-center gap-2 text-sm">
              <input
                type="checkbox" className="size-4 accent-brand" checked={affects.includes(t)}
                onChange={(e) => setAffects(e.target.checked ? [...affects, t] : affects.filter((x) => x !== t))}
              />
              {EFFECT_TARGET_NAMES[t]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onClose} className="text-sm font-semibold text-muted hover:text-fg">Cancelar</button>
        <button type="submit" disabled={busy} className={secondaryButtonSm}>
          {busy && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} Añadir
        </button>
      </div>
    </form>
  );
}
