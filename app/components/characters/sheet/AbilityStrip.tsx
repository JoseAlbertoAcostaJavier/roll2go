import { ABILITY_ABBR, ABILITY_NAMES, fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import { ABILITIES } from "@/lib/rules/types";
import SheetShape from "./SheetShape";
import HelpTitle from "./SheetHelp";
import { panelTitle, sheetBox, statButton } from "./statUi";
import type { SheetData, ShowStat } from "./types";

// Cajas de 40 px con la silueta de Roll20 de fondo; el número va encima
const cell = "group relative mx-auto flex size-10 items-center justify-center font-heading text-base font-bold text-fg";
const cellLabel = "mt-2 block text-[0.6875rem] font-semibold uppercase tracking-wide text-muted";

// Características, como en la hoja de Roll20: la abreviatura y la puntuación en su recuadro arriba; debajo, el modificador
// (caja de esquinas cóncavas) y la salvación (caja achaflanada, tintada de rojo si es competente) con su punto de
// competencia en el borde inferior. La salvación sigue la progresión de las cajas de habilidad (`PROFICIENCY_BOX`): carbón
// sin borde, o carmesí oscuro con borde rojo vivo si es competente. Cada valor abre su desglose.
export default function AbilityStrip({ d, show }: { d: SheetData; show: ShowStat }) {
  return (
    <section aria-label="Características y salvaciones" className={`${sheetBox} p-3`}>
      <HelpTitle as="h2" topic="caracteristicas" headingClass={panelTitle} className="mb-3">Características</HelpTitle>
      <ul className="grid grid-cols-3 gap-x-3 gap-y-4 sm:grid-cols-6 sm:divide-x sm:divide-line sm:gap-x-0">
        {ABILITIES.map((a) => {
          const save = d.saves.find((s) => s.ability === a);
          return (
            <li key={a} className="min-w-0 sm:px-2">
              <div className="mb-2 flex items-center justify-center gap-2">
                <span title={ABILITY_NAMES[a]} className="font-heading text-base font-bold uppercase text-fg">
                  <span aria-hidden="true">{ABILITY_ABBR[a]}</span>
                  <span className="sr-only">{ABILITY_NAMES[a]}</span>
                </span>
                <span className="flex h-6 min-w-7 items-center justify-center rounded-sm border border-line-strong px-1 text-sm font-semibold text-muted">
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
                    className={`${statButton} ${cell}`}
                  >
                    <SheetShape kind="ticket" className="fill-panel-raised stroke-line-strong transition-colors group-hover:stroke-brand-soft print:hidden" />
                    <span className="relative">{fmtMod(d.abilities[a].mod)}</span>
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
                      className={`${statButton} ${cell}`}
                    >
                      <SheetShape
                        kind="notch"
                        className={`transition-colors group-hover:stroke-brand-soft print:hidden ${
                          save.proficient ? "fill-[#5C1D1D] stroke-[#B93838]" : "fill-[#18181B] stroke-transparent"
                        }`}
                      />
                      <span className="relative text-[#F4F4F5]">{fmtMod(save.total)}</span>
                      <span
                        aria-hidden="true"
                        className={`absolute -bottom-1.5 left-1/2 size-3 -translate-x-1/2 rounded-full border print:hidden ${
                          save.proficient ? "border-brand bg-brand" : "border-line-strong bg-panel"
                        }`}
                      />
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
