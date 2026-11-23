import { ShieldCheck } from "lucide-react";
import { ABILITY_ABBR, ABILITY_NAMES, fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import { ABILITIES } from "@/lib/rules/types";
import { boxTitle, sheetBox, statButton } from "./statUi";
import type { SheetData, ShowStat } from "./types";

const cell = "flex h-11 w-full items-center justify-center rounded-md border font-heading text-lg font-bold";
const cellLabel = "mt-1 block text-xs font-semibold text-muted";

// Características: la abreviatura y la puntuación arriba; debajo, el modificador (caja sólida) y la tirada de salvación
// (borde discontinuo; si es competente, un escudo, el borde iluminado y el fondo tintado). Cada valor abre su desglose.
export default function AbilityStrip({ d, show }: { d: SheetData; show: ShowStat }) {
  return (
    <section aria-label="Características y salvaciones" className={`${sheetBox} p-3`}>
      <h2 className={`${boxTitle} mb-3`}>Características</h2>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-6 sm:divide-x sm:divide-line sm:gap-x-0">
        {ABILITIES.map((a) => {
          const save = d.saves.find((s) => s.ability === a);
          return (
            <li key={a} className="min-w-0 sm:px-2">
              <div className="mb-2 flex items-center justify-center gap-2">
                <span title={ABILITY_NAMES[a]} className="font-heading text-sm font-extrabold text-fg">
                  <span aria-hidden="true">{ABILITY_ABBR[a]}</span>
                  <span className="sr-only">{ABILITY_NAMES[a]}</span>
                </span>
                <span className="rounded-md border border-line bg-surface px-1.5 text-xs font-bold text-fg">
                  <span className="sr-only">Puntuación: </span>{d.abilities[a].score}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-center">
                <div>
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    data-print="text"
                    aria-label={`${ABILITY_NAMES[a]}: modificador ${fmtMod(d.abilities[a].mod)}`}
                    onClick={show({ kind: "ability", ability: a })}
                    className={`${statButton} ${cell} border-line bg-surface text-fg`}
                  >
                    {fmtMod(d.abilities[a].mod)}
                  </button>
                  <span aria-hidden="true" className={cellLabel}>Mod</span>
                </div>
                {save && (
                  <div>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      data-print="text"
                      aria-label={`Salvación de ${ABILITY_NAMES[a]}${save.proficient ? ", competente" : ""}: ${fmtMod(save.total)}`}
                      onClick={show({ kind: "save", ability: a })}
                      className={`${statButton} ${cell} relative ${
                        save.proficient
                          ? "border-brand-soft/70 bg-brand/15 text-fg"
                          : "border-dashed border-line-strong/70 bg-surface/40 text-fg"
                      }`}
                    >
                      {fmtMod(save.total)}
                      {save.proficient && (
                        <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 grid size-5 print:hidden place-items-center rounded-full border border-brand-soft/70 bg-panel text-brand-soft">
                          <ShieldCheck size={12} />
                        </span>
                      )}
                    </button>
                    <span aria-hidden="true" className={cellLabel}>Salv.</span>
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
