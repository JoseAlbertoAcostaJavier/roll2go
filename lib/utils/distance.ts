/* Unidad de las distancias que se muestran (velocidad, alcances, sentidos, áreas). Pies por defecto; el usuario puede
   elegir metros en Ajustes. Nunca se enseñan las dos a la vez (auditoría UI/UX 30-11, G-07).

   Muchas distancias ya llegan como texto: los alcances de los conjuros se guardan al importar como «18 metros (60 pies)»
   y la ficha calcula «1,5 m», «6/18 m» o «30 pies (9 m)». `localizeDistances` reescribe cualquiera de esas formas en la
   unidad elegida, así que basta con pasarle el texto justo antes de pintarlo. 5 pies = 1,5 m; 1 milla = 1,5 km. */

export type DistanceUnit = "ft" | "m";

/** Cookie con la unidad elegida (la lee el servidor para pintar ya en la buena). */
export const DISTANCE_UNIT_COOKIE = "dist";
export const DEFAULT_DISTANCE_UNIT: DistanceUnit = "ft";

export function distanceUnitOrDefault(value: string | undefined | null): DistanceUnit {
  return value === "m" || value === "ft" ? value : DEFAULT_DISTANCE_UNIT;
}

const num = (s: string) => Number(s.replace(",", "."));
const es = (n: number) => (Math.round(n * 10) / 10).toLocaleString("es-ES");
const toMeters = (feet: number) => es(feet * 0.3);
const toFeet = (meters: number) => es(meters / 0.3);
const feetWord = (n: string) => (n === "1" ? "pie" : "pies");

/** Distancia en pies → «30 pies» o «9 m». */
export function formatFeet(feet: number, unit: DistanceUnit): string {
  return unit === "m" ? `${toMeters(feet)} m` : `${es(feet)} ${feetWord(es(feet))}`;
}

/** Alcance «20/60» (en pies, como en 5etools) → «20/60 pies» o «6/18 m». */
export function formatFeetRange(range: string, unit: DistanceUnit): string {
  const parts = range.split("/").map((n) => Number(n));
  return unit === "m" ? `${parts.map(toMeters).join("/")} m` : `${parts.map(es).join("/")} pies`;
}

const N = String.raw`\d+(?:[.,]\d+)?`;
const PAIR_M_FT = new RegExp(String.raw`(${N}) (metros?|kilómetros?) \((${N}) (pies?|millas?)\)`, "g");
const PAIR_FT_M = new RegExp(String.raw`(${N}) pies? \((${N}) m\)`, "g");
// «cada metro le cuesta 1 m adicional», «gastar 2 m por cada metro»: son proporciones, no distancias que convertir
const PER_METER_FIRST = /\bcada metro\b([^.\d]*)\b1 (?:m|metro)\b/gi;
const PER_METER_LAST = /\b(\d+) (?:m|metros?)\b([^.\d]*)\bcada metro\b/gi;
const METERS_SHORT = new RegExp(String.raw`(${N}(?:\/${N})*) m\b`, "g");
const METERS_LONG = new RegExp(String.raw`(${N}) metros?\b`, "g");
const FEET = new RegExp(String.raw`(${N}(?:\/${N})*) pies?\b(?! cúbicos)`, "g");

/**
 * Reescribe las distancias de un texto en la unidad elegida:
 * «18 metros (60 pies)», «30 pies (9 m)», «1,5 m», «6/18 m», «1,5 metros» y «30 pies».
 * Lo que no es una distancia (p. ej. «12 pies cúbicos» de una mochila) se deja tal cual.
 */
export function localizeDistances(text: string, unit: DistanceUnit): string {
  if (!text) return text;
  // Parejas: se queda la cifra de la unidad elegida tal cual estaba escrita
  let out = text.replace(PAIR_M_FT, (_, metric: string, metricWord: string, imperial: string, imperialWord: string) =>
    unit === "m" ? `${metric} ${metricWord}` : `${imperial} ${imperialWord}`,
  );
  out = out.replace(PAIR_FT_M, (_, feet: string, meters: string) => (unit === "m" ? `${meters} m` : `${feet} ${feetWord(feet)}`));
  if (unit === "ft") {
    out = out
      .replace(PER_METER_FIRST, (_, middle: string) => `cada pie${middle}1 pie`)
      .replace(PER_METER_LAST, (_, n: string, middle: string) => `${n} ${feetWord(n)}${middle}cada pie`)
      .replace(METERS_SHORT, (_, list: string) => {
        const feet = list.split("/").map((v) => toFeet(num(v)));
        return `${feet.join("/")} ${feet.length === 1 ? feetWord(feet[0]) : "pies"}`;
      })
      .replace(METERS_LONG, (_, v: string) => {
        const feet = toFeet(num(v));
        return `${feet} ${feetWord(feet)}`;
      });
  } else {
    out = out.replace(FEET, (_, list: string) => `${list.split("/").map((v) => toMeters(num(v))).join("/")} m`);
  }
  return out;
}
