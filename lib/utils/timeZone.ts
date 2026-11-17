/** Cookie con la zona horaria del navegador (p. ej. «Europe/Madrid»), para que el servidor pinte las fechas en esa hora. */
export const TIME_ZONE_COOKIE = "tz";

/** Zona por defecto antes de conocer la del navegador: el público de Roll2Go es sobre todo de España. */
export const DEFAULT_TIME_ZONE = "Europe/Madrid";

/** La zona de la cookie si es una zona IANA válida; si no (vacía, manipulada…), la de por defecto. */
export function timeZoneOrDefault(value: string | undefined | null): string {
  if (!value) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("es-ES", { timeZone: value });
    return value;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}
