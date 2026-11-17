"use client";

import { useEffect, useRef, useState } from "react";
import { Dices, Heart, Info, LoaderCircle, Lock, Scale } from "lucide-react";
import { hpCurrentChange } from "@/lib/rules/dnd2024/levels/levelUpSteps";
import type { HpPick } from "../state";

// Como `averageHitDie` del servidor (validateLevel, que no se puede importar aquí): mitad hacia abajo + 1
const averageHitDie = (die: number) => Math.floor(die / 2) + 1;
const fmtMod = (m: number) => (m >= 0 ? `+ ${m}` : `− ${-m}`);
// La animación dura al menos esto aunque el servidor responda antes
const ROLL_MS = 700;
const FACE_MS = 70;

const option = (active: boolean) =>
  `flex flex-1 basis-48 items-start gap-3 rounded-xl border px-4 py-3 text-left transition-colors disabled:cursor-not-allowed ${
    active ? "border-brand bg-brand/10" : "border-line bg-surface/40 enabled:hover:border-line-strong enabled:hover:bg-surface disabled:opacity-50"
  }`;

/* Puntos de golpe máximos del nivel: la media del dado (siempre la misma) o una tirada que hace el servidor. La tirada
   depende del personaje y del nivel (repetirla da lo mismo) y va firmada; el borrador la guarda, así que se conserva al
   volver atrás o recargar y, una vez hecha, ya no se puede cambiar a la media. */
export default function HpStep({ characterId, die, value, onChange, conMod, preview, currentHp }: {
  characterId: string;
  die: number;
  value: HpPick | null;
  onChange: (v: HpPick) => void;
  conMod: number;
  /** PG máximos antes y después con lo elegido (null hasta elegir). */
  preview: { before: number; after: number } | null;
  /** PG actuales de la ficha (null = sin anotar, al máximo). */
  currentHp: number | null;
}) {
  const avg = averageHitDie(die);
  const rolled = value?.method === "roll" ? value : null;
  const [rolling, setRolling] = useState(false);
  const [face, setFace] = useState<number | null>(null);
  const [error, setError] = useState("");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  async function roll() {
    setRolling(true);
    setError("");
    timer.current = setInterval(() => setFace(1 + Math.floor(Math.random() * die)), FACE_MS);
    const started = Date.now();
    try {
      const res = await fetch("/api/dice/hit-die", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ characterId, die }),
      });
      const data = await res.json().catch(() => null);
      await new Promise((r) => setTimeout(r, Math.max(0, ROLL_MS - (Date.now() - started))));
      if (!res.ok || typeof data?.value !== "number" || typeof data?.token !== "string") {
        setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      onChange({ method: "roll", value: data.value, token: data.token, die });
    } catch {
      setError("No se pudo conectar con el servidor.");
    } finally {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
      setFace(null);
      setRolling(false);
    }
  }

  // Lo que suben los PG máximos; además del dado y la CON pueden contar la especie, una dote o una CON mejorada
  const base = value ? value.value + conMod : 0;
  const gained = preview ? preview.after - preview.before : base;
  const extra = gained - base;
  const shown = rolling ? face : value?.value ?? null;
  const current = preview ? hpCurrentChange(currentHp, preview.before, preview.after) : null;

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Tus PG máximos suben lo que saques en el dado de golpe (d{die}) más tu modificador de Constitución. Puedes tomar
        la media, que siempre es {avg}, o lanzar el dado.
      </p>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          className={option(value?.method === "average")}
          disabled={rolling || !!rolled}
          aria-pressed={value?.method === "average"}
          aria-describedby={rolled ? "hp-locked" : undefined}
          onClick={() => onChange({ method: "average", value: avg, die })}
        >
          <Scale size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
          <span>
            <span className="block font-heading font-bold text-fg">Media: {avg}</span>
            <span className="block text-sm text-muted">Siempre {avg}. Puedes cambiar a lanzar el dado hasta confirmar.</span>
          </span>
        </button>
        <button
          type="button"
          className={option(!!rolled)}
          disabled={rolling || !!rolled}
          aria-pressed={!!rolled}
          aria-describedby={rolled ? "hp-locked" : "hp-roll-warning"}
          onClick={roll}
        >
          {rolling
            ? <LoaderCircle size={20} className="mt-0.5 shrink-0 animate-spin text-muted" aria-hidden="true" />
            : rolled ? <Lock size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />
            : <Dices size={20} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" />}
          <span>
            <span className="block font-heading font-bold text-fg">{rolled ? `Tirada: ${rolled.value}` : `Lanzar d${die}`}</span>
            <span className="block text-sm text-muted">{rolled ? "Resultado fijado para esta subida." : `De 1 a ${die}. El resultado queda fijado.`}</span>
          </span>
        </button>
      </div>

      {!rolled && (
        <p id="hp-roll-warning" className="flex items-start gap-2 rounded-md border border-line bg-surface/40 p-3 text-sm text-fg">
          <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-soft" />
          <span>
            Si lanzas el dado, el resultado queda fijado para esta subida: no podrás repetirlo ni cambiarlo por la media.
            Aunque vuelvas atrás, recargues la página o lo lances desde otro dispositivo, saldrá el mismo número.
          </span>
        </p>
      )}
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <div className="flex flex-wrap items-center gap-5 rounded-xl border border-line bg-surface/40 p-4">
        <span
          key={rolling ? "rolling" : `${value?.method}-${value?.value}`}
          aria-hidden="true"
          className={`flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border-2 font-heading text-3xl font-extrabold ${
            rolling ? "animate-pulse border-brand text-muted" : shown !== null ? "animate-pop border-brand text-fg" : "border-line text-muted"
          }`}
        >
          {shown ?? "?"}
        </span>
        <div className="min-w-0 flex-1 space-y-1 text-sm" aria-live="polite">
          {value && !rolling ? (
            <>
              <p className="text-muted">{rolled ? "Tirada (fijada)" : "Media"}</p>
              <p className="font-heading text-lg font-bold text-fg">
                PG máximos {preview ? <>{preview.before} → {preview.after}</> : null}{" "}
                <span className="text-base font-semibold text-muted">(+{gained})</span>
              </p>
              <p className="text-muted">
                {value.value} {rolled ? "de la tirada" : "de la media"} {fmtMod(conMod)} de Constitución
                {extra ? ` ${fmtMod(extra)} de otros rasgos` : ""}
              </p>
              {current && (
                <p className="flex items-start gap-1.5 pt-1 text-muted">
                  <Heart size={14} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-soft" />
                  {current.text}
                </p>
              )}
              {rolled && <p id="hp-locked" className="sr-only">Tirada hecha: no se puede repetir ni cambiar a la media.</p>}
            </>
          ) : (
            <p className="text-muted">{rolling ? "Tirando…" : "Elige la media o lanza el dado."}</p>
          )}
        </div>
      </div>
    </div>
  );
}
