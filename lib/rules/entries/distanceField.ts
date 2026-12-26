// Distancias en un campo de texto: se escriben en la unidad del usuario y se guardan siempre en pies. Módulo puro.
import type { DistanceUnit } from "@/lib/utils/distance";

/** «4,5» en metros → 15. `null` si está vacío o no es una distancia. */
export function toFeetInput(value: string, unit: DistanceUnit): number | null {
  const v = value.trim().replace(",", ".");
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(v)) return null;
  return Math.round(unit === "m" ? Number(v) / 0.3 : Number(v));
}

/** 15 → «4,5» en metros. Vacío si no hay distancia. */
export function fromFeet(feet: number, unit: DistanceUnit): string {
  if (!Number.isFinite(feet)) return "";
  return String(unit === "m" ? Math.round(feet * 3) / 10 : feet).replace(".", ",");
}
