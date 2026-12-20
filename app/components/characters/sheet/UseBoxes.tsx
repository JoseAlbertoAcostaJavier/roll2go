"use client";

import { Check, Minus, Plus } from "lucide-react";

const MAX_BOXES = 10;

// Rombo de espacio de conjuro (`spell-slot.svg`), dibujado en línea para pintar relleno y trazo con los tokens
const SLOT_PATH = "M24.4,49.2c0.9,0.9,2.2,0.9,3.1,0l21.9-21.9c0.9-0.9,0.9-2.2,0-3.1L27.6,2.4c-0.9-0.9-2.2-0.9-3.1,0L2.6,24.3c-0.9,0.9-0.9,2.2,0,3.1L24.4,49.2z";

// Cuadrados de uso (usos de rasgos) y rombos (espacios de conjuro), como en Roll20: disponible = relleno rojo (el cuadrado
// con su ✓); gastado = solo el contorno rojo, vacío. Se gastan de derecha a izquierda: los gastados son siempre los
// últimos. Pulsar uno disponible gasta desde él hasta el final (el de la derecha del todo gasta solo uno); pulsar uno
// gastado lo recupera junto con los de su izquierda. Con más de 10, «n / máx» con − y +. Sin `onSet`, solo lectura.
// En móvil, más separación y una zona pulsable invisible de 32 × 40 px: gastar un espacio sin querer cambia datos.
export default function UseBoxes({ count, used, onSet, busy, label, itemLabel, size = "sm", tag, className = "", diamond = false }: {
  count: number;
  used: number;
  /** null = solo lectura. Recibe los usos gastados que quedan. */
  onSet: ((used: number) => void) | null;
  busy: boolean;
  /** Nombre del conjunto («Espacios de nivel 1», «Furia»). */
  label: string;
  /** Nombre de cada cuadrado («Espacio de nivel 1»); por defecto, `label`. */
  itemLabel?: string;
  size?: "sm" | "md";
  /** Etiqueta antes de los cuadrados («Pacto»). */
  tag?: string;
  className?: string;
  /** Rombos en vez de cuadrados (espacios de conjuro). */
  diamond?: boolean;
}) {
  const spent = Math.max(0, Math.min(used, count));
  const free = count - spent;
  const each = itemLabel ?? label;
  const side = size === "md" ? "h-5 w-5" : "h-4 w-4";
  const iconSize = size === "md" ? 14 : 12;
  const small = "ml-1 text-xs font-normal normal-case tracking-normal text-muted";

  if (count > MAX_BOXES) {
    const btn = "flex h-6 w-6 items-center justify-center rounded-sm border-2 border-brand text-brand-soft enabled:hover:bg-brand/20 disabled:opacity-60";
    return (
      <span role={onSet ? "group" : undefined} aria-label={onSet ? label : undefined} className={`inline-flex items-center gap-1.5 ${className}`}>
        {tag && <span className="text-xs font-semibold text-muted">{tag}</span>}
        {onSet && (
          <button type="button" disabled={busy || free <= 0} aria-label={`Gastar un uso de ${each}`} title="Gastar" onClick={() => onSet(spent + 1)} className={btn}>
            <Minus size={14} aria-hidden="true" />
          </button>
        )}
        <span className="min-w-12 text-center text-sm font-semibold tabular-nums">
          <span aria-hidden="true">{free} / {count}</span>
          <span className="sr-only">{label}: {free} de {count} disponibles</span>
        </span>
        {onSet && (
          <button type="button" disabled={busy || spent <= 0} aria-label={`Recuperar un uso de ${each}`} title="Recuperar" onClick={() => onSet(spent - 1)} className={btn}>
            <Plus size={14} aria-hidden="true" />
          </button>
        )}
      </span>
    );
  }

  return (
    <span role={onSet ? "group" : undefined} aria-label={onSet ? label : undefined} className={`inline-flex items-center gap-2 max-md:gap-3.5 ${className}`}>
      {tag && <span className="text-xs font-semibold text-muted">{tag}</span>}
      {Array.from({ length: count }, (_, i) => {
        const isSpent = i >= free;
        const box = diamond
          ? `relative flex ${side} shrink-0 items-center justify-center transition-transform`
          : `relative flex ${side} shrink-0 items-center justify-center rounded-sm border-2 border-brand text-white transition-colors ${isSpent ? "bg-transparent" : "bg-brand"}`;
        const face = diamond ? (
          <svg aria-hidden="true" viewBox="0 0 52 52" className="absolute inset-[-2px] size-[calc(100%+4px)] overflow-visible">
            <path d={SLOT_PATH} strokeWidth={4} className={`stroke-brand transition-colors ${isSpent ? "fill-transparent" : "fill-brand"}`} />
          </svg>
        ) : !isSpent ? <Check size={iconSize} strokeWidth={3} aria-hidden="true" className="print:text-black" /> : null;
        if (!onSet) return <span key={i} className={box} aria-hidden="true">{face}</span>;
        return (
          <button
            key={i}
            type="button"
            disabled={busy}
            aria-label={`${each}, ${isSpent ? "gastado" : "libre"} (${i + 1} de ${count})`}
            title={isSpent ? "Recuperar" : "Gastar"}
            onClick={() => onSet(isSpent ? count - i - 1 : count - i)}
            className={`${box} after:absolute after:left-1/2 after:top-1/2 after:h-8 after:w-6 after:-translate-x-1/2 after:-translate-y-1/2 max-md:after:h-10 max-md:after:w-8 enabled:hover:scale-110 disabled:opacity-60`}
          >
            {face}
          </button>
        );
      })}
      <span className={small}>
        {free}/{count}
        {!onSet && <span className="sr-only"> {label} disponibles</span>}
      </span>
    </span>
  );
}
