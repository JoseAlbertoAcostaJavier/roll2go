"use client";

import { createContext, useCallback, useContext } from "react";
import { DEFAULT_DISTANCE_UNIT, formatFeet, localizeDistances, type DistanceUnit } from "@/lib/utils/distance";

/* Unidad de distancia elegida (pies o metros). Sale de la cookie `dist` que lee el layout, así que el HTML del servidor
   ya llega en la buena unidad y no cambia al hidratar. Se cambia en Ajustes › Preferencias. */
const DistanceUnitContext = createContext<DistanceUnit>(DEFAULT_DISTANCE_UNIT);

export function DistanceUnitProvider({ unit, children }: { unit: DistanceUnit; children: React.ReactNode }) {
  return <DistanceUnitContext.Provider value={unit}>{children}</DistanceUnitContext.Provider>;
}

export function useDistanceUnit(): DistanceUnit {
  return useContext(DistanceUnitContext);
}

/** Texto con distancias en la unidad elegida. Sirve dentro de componentes de servidor (la ficha), que no leen el contexto. */
export function Dist({ children }: { children: string | null | undefined }) {
  const unit = useDistanceUnit();
  return <>{children ? localizeDistances(children, unit) : children}</>;
}

/** Solo la cifra de una distancia en pies, en la unidad elegida (para casillas como la de Velocidad: «30» o «9»). */
export function FeetNumber({ feet }: { feet: number }) {
  const unit = useDistanceUnit();
  return <>{formatFeet(feet, unit).split(" ")[0]}</>;
}

/** Nombre corto de la unidad elegida: «pies» o «m». */
export function UnitLabel() {
  return <>{useDistanceUnit() === "m" ? "m" : "pies"}</>;
}

/** Función que reescribe las distancias de un texto en la unidad elegida («18 metros (60 pies)» → «60 pies»). */
export function useLocalizeDistances(): (text: string) => string {
  const unit = useDistanceUnit();
  return useCallback((text: string) => localizeDistances(text, unit), [unit]);
}
