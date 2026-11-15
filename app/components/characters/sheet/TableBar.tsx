"use client";

import { useEffect, useState } from "react";
import { HP_EVENT } from "./HpEditor";
import { RollModeBar } from "./rolls";
import type { SheetData, ShowStat } from "./types";

type Hp = { current: number; temp: number };

/** `id` de la caja de Puntos de golpe, a la que lleva el botón de PG de la barra. */
export const HP_BOX_ID = "puntos-de-golpe";

// Barra de mesa (solo móvil): fija arriba mientras se recorre la ficha, con lo que se mira en cada turno sin subir:
// los PG (llevan a su caja para curar o recibir daño), la CA (abre su desglose) y el modo de tirada. Los PG siguen al
// editor al momento (`HP_EVENT`), también los cambios aún sin guardar.
export default function TableBar({ d, show }: { d: Pick<SheetData, "hp" | "ac">; show: ShowStat }) {
  const [hp, setHp] = useState<Hp>({ current: Math.min(d.hp.current, d.hp.max), temp: d.hp.temp });
  // Si el servidor trae otros PG (descanso, otra pestaña), se adoptan
  const serverKey = `${d.hp.current}/${d.hp.temp}/${d.hp.max}`;
  const [seen, setSeen] = useState(serverKey);
  if (seen !== serverKey) {
    setSeen(serverKey);
    setHp({ current: Math.min(d.hp.current, d.hp.max), temp: d.hp.temp });
  }
  useEffect(() => {
    const onHp = (e: Event) => setHp((e as CustomEvent<Hp>).detail);
    window.addEventListener(HP_EVENT, onHp);
    return () => window.removeEventListener(HP_EVENT, onHp);
  }, []);

  const ratio = d.hp.max > 0 ? hp.current / d.hp.max : 0;
  // Mismo código de color que la barra de vida de la caja
  const tone = ratio <= 0.25 ? "text-brand-soft" : ratio <= 0.5 ? "text-yellow-400" : "text-fg";
  const goToHp = () => {
    const box = document.getElementById(HP_BOX_ID);
    box?.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  return (
    <div className="sticky top-0 z-40 -mx-4 flex h-14 items-center gap-1.5 border-b border-line bg-surface px-3 sm:-mx-5 sm:px-5 md:hidden print:hidden">
      <button
        type="button"
        onClick={goToHp}
        aria-label={`Puntos de golpe: ${hp.current} de ${d.hp.max}${hp.temp > 0 ? `, más ${hp.temp} temporales` : ""}. Ir a la caja de puntos de golpe`}
        className="flex h-10 shrink-0 items-center gap-1 rounded-md border border-line-strong px-2 font-heading"
      >
        <span className="text-xs font-bold text-muted">PG</span>
        <span className={`text-lg font-extrabold ${tone}`}>{hp.current}</span>
        <span className="text-sm font-bold text-muted">/{d.hp.max}</span>
        {hp.temp > 0 && <span className="text-sm font-bold text-sky-400">+{hp.temp}</span>}
      </button>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={show({ kind: "ac" })}
        aria-label={`Clase de armadura: ${d.ac}`}
        className="flex h-10 shrink-0 items-center gap-1 rounded-md border border-line-strong px-2 font-heading"
      >
        <span className="text-xs font-bold text-muted">CA</span>
        <span className="text-lg font-extrabold text-fg">{d.ac}</span>
      </button>
      <div className="ml-auto">
        <RollModeBar compact />
      </div>
    </div>
  );
}
