"use client";

import { useId, useState } from "react";
import { DICE_EXAMPLES, idleDiceMessage } from "@/lib/shared/dice";
import MaskIcon from "@/app/components/ui/MaskIcon";
/*
  Roll define la estructura de un lanzamiento de dados. 
  Quick es un array de expresiones de dados predefinidas para lanzamientos rápidos.
  DiceRoller es un componente que permite a los usuarios lanzar dados, manteniendo un historial de dichos
  lanzamientos. Su funcionamiento esta basado en /roll/route.ts, que es la API que procesa la expresión de dados 
  y devuelve el resultado. Antes de la primera tirada, el panel de resultado dice qué se va a lanzar (o si lo escrito no
  es válido) y, debajo del campo, unos ejemplos enseñan la sintaxis con modificador.
*/
type Roll = { id: string; dice: string; sides: number; rolls: number[]; modifier: number; total: number };
const QUICK = ["1d4", "1d6", "1d8", "1d10", "1d12", "1d20", "1d100"];
// Silueta del dado tirado (public/assets/icons/dice); el d100 se pinta como un d10
const DICE_ICON: Record<number, string> = { 4: "d4", 6: "d6", 8: "d8", 10: "d10", 12: "d12", 20: "d20", 100: "d10" };

/* `bare`: sin tarjeta propia ni título, para ir dentro de un bloque que ya los tiene (la portada; auditoría UI/UX 30-11,
   HOME-06: era una tarjeta dentro de otra). */
export default function DiceRoller({ bare = false }: { bare?: boolean }) {
  const titleId = useId(); // único aunque haya varias en la página (la portada ya tiene su propio «dice-title»)
  const [expr, setExpr] = useState("1d20");
  const [history, setHistory] = useState<Roll[]>([]);
  const [error, setError] = useState("");

  async function roll(dice: string = expr) {
    setError("");
    try {
      const res = await fetch(`/api/roll?dice=${encodeURIComponent(dice)}`);
      const data = await res.json();
      if (!res.ok) return setError(data.error);
      setHistory((h) => [{ ...data, id: crypto.randomUUID() }, ...h].slice(0, 8));
    } catch {
      setError("No se pudo conectar con el servidor.");
    }
  }

  const last = history[0];
  const single = last && last.sides === 20 && last.rolls.length === 1;
  const crit = single ? (last.rolls[0] === 20 ? "crit" : last.rolls[0] === 1 ? "fail" : "") : "";

  // Colores del cuadro de resultado: verde en 20 natural, rojo en 1, gris en el resto
  const tone =
    crit === "crit"
      ? { box: "border-success", num: "text-success" }
      : crit === "fail"
        ? { box: "border-brand", num: "text-brand" }
        : { box: "border-line", num: "text-fg" };

  return (
    <section aria-labelledby={bare ? undefined : titleId} aria-label={bare ? "Tirar dados" : undefined} className={bare ? "" : "rounded-xl border border-line bg-panel p-5 sm:p-6"}>
      {!bare && <h2 id={titleId} className="mb-3.5 font-heading text-lg font-bold">Tirar dados</h2>}

      <div className="mb-3 flex flex-wrap gap-1.5">
        {QUICK.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => { setExpr(d); roll(d); }}
            className="rounded-md border border-line bg-surface px-3 py-1.5 font-heading text-sm font-semibold text-fg transition-colors hover:border-brand hover:text-brand-soft focus-visible:border-brand focus-visible:text-brand-soft"
          >
            {d}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <input
          value={expr}
          onChange={(e) => setExpr(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && roll()}
          aria-label="Expresión de dados"
          placeholder="2d6+3"
          className="min-w-0 flex-1 rounded-md border border-line-strong bg-surface-inset px-3 py-2.5 text-base text-fg"
        />
        <button
          type="button"
          onClick={() => roll()}
          className="rounded-md bg-brand px-5 py-2.5 font-heading text-base font-bold text-white transition-colors hover:bg-brand-hover"
        >
          Tirar
        </button>
      </div>

      <p className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted">
        <span>Ejemplos:</span>
        {DICE_EXAMPLES.map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => { setExpr(d); setError(""); }}
            aria-label={`Escribir ${d}`}
            className="min-h-8 rounded-md px-1.5 font-mono text-fg underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-fg"
          >
            {d}
          </button>
        ))}
      </p>

      {error && <p className="mt-2.5 text-sm text-brand-soft" role="alert">{error}</p>}

      <div
        className={`mt-4 flex min-h-24 flex-col items-center justify-center gap-0.5 rounded-lg border border-dashed p-2 text-center text-muted ${tone.box}`}
        aria-live="polite"
      >
        {last ? (
          <>
            {/* El dado gira y cae con el total encima (sin animación si se pide movimiento reducido) */}
            <span key={last.id} className="relative grid size-24 animate-dice-roll place-items-center">
              {DICE_ICON[last.sides] && (
                <MaskIcon src={`/assets/icons/dice/${DICE_ICON[last.sides]}.svg`} size={96} className="absolute inset-0 text-line-strong" />
              )}
              <strong className={`relative font-heading text-5xl font-extrabold leading-none drop-shadow ${tone.num}`}>
                {last.total}
              </strong>
            </span>
            <span className="text-sm">
              {last.dice} → [{last.rolls.join(", ")}]
              {last.modifier ? ` ${last.modifier > 0 ? "+" : ""}${last.modifier}` : ""}
            </span>
          </>
        ) : (
          <span className="px-2 text-sm">{idleDiceMessage(expr)}</span>
        )}
      </div>

      {history.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2.5 text-muted">
          {history.slice(1).map((h) => (
            <li key={h.id}><b className="text-fg">{h.total}</b> <small>{h.dice}</small></li>
          ))}
        </ul>
      )}
    </section>
  );
}