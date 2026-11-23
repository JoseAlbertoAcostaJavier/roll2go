// Estado de la vida para pintar la caja de PG: sano por encima de la mitad, herido hasta un cuarto y crítico por debajo.
// Módulo puro.

export type HpTone = "healthy" | "wounded" | "critical";

/** Proporción de vida (0-1) que queda; sin máximo, 0. */
export const hpRatio = (current: number, max: number) => (max > 0 ? Math.min(1, Math.max(0, current / max)) : 0);

/** Tono de la vida: «healthy» (>50 %), «wounded» (25-50 %) o «critical» (<25 %). */
export function hpTone(current: number, max: number): HpTone {
  const r = hpRatio(current, max);
  return r > 0.5 ? "healthy" : r >= 0.25 ? "wounded" : "critical";
}
