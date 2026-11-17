"use client";

import { createContext, useContext, useEffect } from "react";
import { DEFAULT_TIME_ZONE, TIME_ZONE_COOKIE } from "@/lib/utils/timeZone";

/* Zona horaria con la que el servidor pinta las fechas (LocalDate, SessionDate). Sale de la cookie `tz`, que este proveedor
   guarda con la zona del navegador en la primera visita; sin ella, la hora de España. Así el HTML del servidor ya trae la
   hora correcta y no cambia al hidratar (antes llegaba en UTC y saltaba una o dos horas). */
const TimeZoneContext = createContext<string>(DEFAULT_TIME_ZONE);

export function TimeZoneProvider({ zone, children }: { zone: string; children: React.ReactNode }) {
  useEffect(() => {
    const browser = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (browser && browser !== zone) {
      document.cookie = `${TIME_ZONE_COOKIE}=${encodeURIComponent(browser)}; path=/; max-age=31536000; samesite=lax`;
    }
  }, [zone]);
  return <TimeZoneContext.Provider value={zone}>{children}</TimeZoneContext.Provider>;
}

/** Zona horaria para el render del servidor (y la primera pasada al hidratar). */
export function useServerTimeZone() {
  return useContext(TimeZoneContext);
}
