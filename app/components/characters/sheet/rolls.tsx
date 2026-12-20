"use client";

import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Dices, TriangleAlert, X } from "lucide-react";
import { conditionRollEffect, conditionRollSummary, effectsLabel, resolveRollMode, type RollKind } from "@/lib/rules/dnd2024/sheet/conditionRolls";
import useDismiss from "@/app/components/ui/useDismiss";

type Mode = "normal" | "advantage" | "disadvantage";
/** `flag`: 20 natural en un ataque (crítico) o 1 natural (fallo automático). */
type RollResult = { id: number; label: string; total: number; detail: string; note?: string; flag?: "crit" | "fumble" };
type Api = { roll: (label: string, expr: string, d20: boolean, kind?: RollKind) => void };

/** Evento de ventana con los estados activos (`detail`: claves de estado), que lanza la caja de Estados al cambiarlos. */
export const CONDITIONS_EVENT = "roll2go:conditions";

const RollContext = createContext<Api | null>(null);
const ModeContext = createContext<{ mode: Mode; setMode: (m: Mode) => void; conditions: string[] } | null>(null);

const MODES: { id: Mode; label: string }[] = [
  { id: "normal", label: "Normal" },
  { id: "advantage", label: "Ventaja" },
  { id: "disadvantage", label: "Desventaja" },
];

type ApiRoll = { rolls: number[]; modifier: number; total: number };
async function fetchRoll(expr: string): Promise<ApiRoll> {
  const res = await fetch(`/api/roll?dice=${encodeURIComponent(expr)}`);
  if (!res.ok) throw new Error("tirada");
  return res.json();
}

// Tiradas de la ficha: el modo (normal, ventaja, desventaja) se aplica a las de d20 y los resultados aparecen abajo. No se
// guardan. Los estados activos (Derribado, Envenenado…) ponen solos su ventaja o desventaja en las tiradas a las que
// afectan (`kind`), combinados con el modo elegido; el aviso de la tirada dice por qué. Un 20 natural en un ataque se
// anuncia como crítico y un 1 como fallo automático.
export function RollProvider({ conditions: initial = [], children }: { conditions?: string[]; children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("normal");
  const [results, setResults] = useState<RollResult[]>([]);
  const [conditions, setConditions] = useState(initial);
  // Los estados del servidor (al recargar) y los que cambia la caja de Estados al momento
  const initialKey = initial.join();
  const [seenInitial, setSeenInitial] = useState(initialKey);
  if (seenInitial !== initialKey) {
    setSeenInitial(initialKey);
    setConditions(initial);
  }
  useEffect(() => {
    const onChange = (e: Event) => setConditions((e as CustomEvent<string[]>).detail);
    window.addEventListener(CONDITIONS_EVENT, onChange);
    return () => window.removeEventListener(CONDITIONS_EVENT, onChange);
  }, []);

  async function roll(label: string, expr: string, d20: boolean, kind?: RollKind) {
    const id = Date.now();
    try {
      const { mode: used, reasons } = d20 ? resolveRollMode(mode, conditionRollEffect(conditions, kind)) : { mode: "normal" as Mode, reasons: [] };
      const two = d20 && used !== "normal";
      const [a, b] = await Promise.all([fetchRoll(expr), two ? fetchRoll(expr) : Promise.resolve(null)]);
      const kept = !b ? a : (used === "advantage" ? a.total >= b.total : a.total <= b.total) ? a : b;
      const mod = kept.modifier ? ` ${kept.modifier > 0 ? "+" : "−"} ${Math.abs(kept.modifier)}` : "";
      const why = reasons.length > 0 ? `, ${reasons.join(", ")}` : "";
      const detail = b
        ? `${a.rolls[0]} y ${b.rolls[0]} (${used === "advantage" ? "ventaja" : "desventaja"}${why})${mod}`
        : `${kept.rolls.join(" + ")}${mod}${why ? ` (${reasons.join(", ")})` : ""}`;
      const natural = kept.rolls[0];
      const flag: RollResult["flag"] = kind === "attack" ? (natural === 20 ? "crit" : natural === 1 ? "fumble" : undefined) : undefined;
      setResults((r) => [{ id, label, total: kept.total, detail, flag }, ...r].slice(0, 3));
      // Se van solos a los 8 s para no tapar la tabla; un crítico o una pifia se quedan hasta cerrarlos
      if (!flag) setTimeout(() => setResults((all) => all.filter((x) => x.id !== id)), 8000);
    } catch {
      setResults((r) => [{ id, label, total: 0, detail: "", note: "No se pudo tirar." }, ...r].slice(0, 3));
    }
  }

  return (
    <ModeContext.Provider value={{ mode, setMode, conditions }}>
      <RollContext.Provider value={{ roll }}>
        {children}
        {/* La región viva existe siempre (vacía) para que los lectores de pantalla anuncien también la primera tirada.
            En escritorio va abajo a la derecha, encima del asistente, lejos de la tabla central */}
        <ul aria-live="polite" className="fixed bottom-20 left-1/2 z-40 w-72 max-w-[calc(100vw-2rem)] -translate-x-1/2 space-y-1.5 empty:hidden md:left-auto md:right-5 md:translate-x-0 print:hidden">
            {results.map((r) => (
              <li
                key={r.id}
                className={`flex animate-pop items-center gap-3 rounded-lg border bg-overlay px-3 py-2 shadow-overlay ${r.flag === "crit" ? "border-brand-soft" : "border-line-strong"}`}
              >
                {r.note ? <p className="flex-1 text-sm text-danger">{r.note}</p> : (
                  <>
                    <span className={`font-heading text-2xl font-extrabold ${r.flag === "crit" ? "text-brand-soft" : r.flag === "fumble" ? "text-muted" : "text-fg"}`}>{r.total}</span>
                    <span className="min-w-0 flex-1">
                      {r.flag && (
                        <span className={`block font-heading text-xs font-extrabold uppercase ${r.flag === "crit" ? "text-brand-soft" : "text-muted"}`}>
                          {r.flag === "crit" ? "¡Crítico! Dobla los dados de daño" : "1 natural: fallo automático"}
                        </span>
                      )}
                      <span className="block truncate text-sm font-semibold text-fg">{r.label}</span>
                      <span className="block text-xs text-muted">{r.detail}</span>
                    </span>
                  </>
                )}
                <button type="button" aria-label="Cerrar" onClick={() => setResults((all) => all.filter((x) => x.id !== r.id))} className="text-muted hover:text-fg">
                  <X size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
        </ul>
      </RollContext.Provider>
    </ModeContext.Provider>
  );
}

// Etiquetas cortas de la barra de mesa móvil (el nombre completo va en `aria-label`)
const SHORT_LABELS: Record<Mode, string> = { normal: "Normal", advantage: "Vent.", disadvantage: "Desv." };

// Barra de modos de tirada. `compact`: la de la barra de mesa móvil, con botones de 40 px de alto y etiquetas cortas.
// Cada barra tiene su propio grupo de radios (`useId`): hay dos a la vez en la ficha y comparten el modo por contexto.
export function RollModeBar({ compact = false }: { compact?: boolean }) {
  const ctx = useContext(ModeContext);
  const name = useId();
  const popoverId = useId();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, open, () => setOpen(false));
  if (!ctx) return null;
  // Estados que cambian tiradas: se aplican solos; aquí se avisa. En la barra móvil, un botón que despliega el texto
  // (un `title` no se puede leer al tacto)
  const notice = conditionRollSummary(ctx.conditions);
  // Modo con el que saldrá un ataque: si un estado lo cambia, se marca con un contorno discontinuo además del elegido
  const attack = resolveRollMode(ctx.mode, conditionRollEffect(ctx.conditions, "attack"));
  const overridden = attack.mode !== ctx.mode;
  return (
    <div className={`flex items-center print:hidden ${compact ? "gap-1" : "flex-wrap justify-end gap-x-3 gap-y-1"}`}>
      {/* Una píldora con el número de efectos; el detalle, en un aviso al pasar el ratón o enfocarla y al pulsarla (al tacto) */}
      {notice.length > 0 && (
        <div ref={box} className="group/fx relative">
          <button
            type="button"
            aria-expanded={open}
            aria-controls={popoverId}
            aria-label={`${effectsLabel(notice.length)} que cambian tus tiradas`}
            onClick={() => setOpen((o) => !o)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full border border-brand/40 bg-brand/15 font-semibold text-brand-soft transition-colors hover:border-brand-soft ${compact ? "size-9 justify-center" : "px-2.5 py-1 text-xs"}`}
          >
            <TriangleAlert size={compact ? 16 : 14} aria-hidden="true" />
            {!compact && <span aria-hidden="true">{effectsLabel(notice.length)}</span>}
          </button>
          <div
            id={popoverId}
            className={`absolute right-0 top-full z-50 mt-2 w-64 animate-pop rounded-md border border-line-strong bg-overlay p-3 text-sm text-fg shadow-overlay ${
              open ? "block" : "hidden group-hover/fx:block group-focus-within/fx:block"
            } ${compact ? "left-1/2 right-auto -translate-x-1/2" : ""}`}
          >
            <p className="mb-1 text-xs font-semibold text-muted">Se aplica solo</p>
            <ul className="space-y-1">{notice.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        </div>
      )}
    <div role="radiogroup" aria-label="Modo de tirada" className={`flex items-center ${compact ? "gap-1" : "gap-0.5"}`}>
      {!compact && <Dices size={16} aria-hidden="true" className="mr-1.5 text-muted" />}
      {MODES.map((m) => (
        <label
          key={m.id}
          title={overridden && attack.mode === m.id ? `Así saldrán los ataques: ${attack.reasons.join(", ")}` : undefined}
          // En escritorio, pestañas inclinadas como los selectores de modo de Roll20; el texto se endereza dentro
          className={`flex cursor-pointer items-center font-heading text-xs font-bold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-soft ${
            compact ? "h-10 rounded-md px-1.5" : "-skew-x-12 rounded-sm px-3 py-1"
          } ${
            // «Normal» activo es neutro; ventaja o desventaja se marcan en rojo porque cambian todas las tiradas
            ctx.mode !== m.id
              ? overridden && attack.mode === m.id ? "text-brand-soft outline-1 -outline-offset-1 outline-dashed outline-brand-soft" : "text-muted hover:text-fg"
              : m.id === "normal" ? "bg-surface text-fg ring-1 ring-inset ring-line-strong" : "bg-brand text-white"
          }`}
        >
          <input
            type="radio"
            name={name}
            aria-label={`${m.label}${overridden && attack.mode === m.id ? ` (así saldrán los ataques por ${attack.reasons.join(", ")})` : ""}`}
            className="sr-only"
            checked={ctx.mode === m.id}
            onChange={() => ctx.setMode(m.id)}
          />
          {compact ? SHORT_LABELS[m.id] : <span className="skew-x-12">{m.label}</span>}
        </label>
      ))}
    </div>
    </div>
  );
}

// Subrayado de las tiradas en línea: una elipse de 3 px que se afila hacia los extremos (degradado radial del color del texto
// a transparente) y su halo difuso, que aparecen bajo la expresión al pasar el ratón o con el foco del teclado
const rollGlow =
  "before:pointer-events-none before:absolute before:-bottom-1 before:left-0 before:right-0 before:h-[3px] before:rounded-[50%] before:bg-[radial-gradient(ellipse_at_center,currentColor_0%,currentColor_30%,transparent_72%)] before:opacity-0 before:shadow-[0_1px_10px_1px_color-mix(in_srgb,currentColor_55%,transparent)] before:transition-opacity before:content-[''] group-hover:before:opacity-100 group-focus-visible:before:opacity-100 print:before:hidden";

// (el botón lleva `group`; el subrayado va en el envoltorio del texto)
// Valor que se tira al pulsarlo (golpe, daño…). Al imprimir se ve como texto
export function RollButton({ label, expr, d20 = false, kind, variant = "inline", className = "", children }: {
  label: string; expr: string; d20?: boolean;
  /** Tipo de tirada de d20, para que los estados apliquen su ventaja o desventaja. */
  kind?: RollKind;
  /** `inline`: el número dentro de una fila (en pantallas táctiles, ficha de 44 px); `plain`: botón con estilo propio. */
  variant?: "inline" | "plain";
  className?: string; children: ReactNode;
}) {
  const api = useContext(RollContext);
  const modes = useContext(ModeContext);
  if (!api) return <span className={className}>{children}</span>;
  // Si un estado o el modo cambian esta tirada, se ve en el propio botón («D» o «V») y se dice en su nombre accesible
  const used = d20 && modes ? resolveRollMode(modes.mode, conditionRollEffect(modes.conditions, kind)).mode : "normal";
  const usedText = used === "advantage" ? ", con ventaja" : used === "disadvantage" ? ", con desventaja" : "";
  return (
    <button
      type="button"
      data-print="text"
      title={`Tirar ${expr}${usedText}`}
      aria-label={`Tirar ${label}: ${expr}${usedText}`}
      onClick={() => api.roll(label, expr, d20, kind)}
      // Con ratón, el número en línea con una zona pulsable algo mayor (pseudoelemento). En pantallas táctiles (en la mesa,
      // con el dedo), una ficha visible de al menos 44 × 44 px (WCAG 2.5.8 con margen) para no fallar el golpe y tirar el daño
      //
      // Al pasar el ratón, bajo toda la expresión, un subrayado elíptico afilado en los extremos con un halo difuso del color
      // del propio texto (`currentColor`): coral en el daño, verde en la curación… (como en Roll20). Va en `::before`;
      // `::after` es la zona pulsable
      className={`relative cursor-pointer rounded-md text-left focus-visible:outline-2 focus-visible:outline-brand-soft print:after:hidden ${
        variant === "inline"
          ? `group after:absolute after:-inset-x-1.5 after:-inset-y-2.5 after:content-[''] pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:min-w-11 pointer-coarse:items-center pointer-coarse:justify-center pointer-coarse:border pointer-coarse:border-line-strong pointer-coarse:bg-surface pointer-coarse:px-2.5 pointer-coarse:no-underline pointer-coarse:after:hidden print:inline print:min-h-0 print:min-w-0 print:border-0 print:bg-transparent print:px-0`
          : ""
      } ${className}`}
    >
      {/* El subrayado va en un envoltorio del ancho del texto: el botón puede ocupar toda su columna */}
      {variant === "inline" ? <span className={`relative inline-block pointer-coarse:before:hidden ${rollGlow}`}>{children}</span> : children}
      {used !== "normal" && <span aria-hidden="true" className="ml-0.5 align-super text-xs print:hidden">{used === "advantage" ? "V" : "D"}</span>}
    </button>
  );
}
