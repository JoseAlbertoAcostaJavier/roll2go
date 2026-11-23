// Datos derivados para las tarjetas de «Mis personajes»: el tono del avatar sin retrato según la clase, la insignia de
// nivel y el texto de progreso de un borrador. Módulo puro.

// Tono de cada clase (por su identificador de icono): un color profundo que se funde con el panel. Las que no están,
// el pizarra neutro.
const CLASS_TONES: Record<string, string> = {
  barbarian: "#7a2228", // carmesí
  bard: "#7a2a5e", // magenta
  cleric: "#7a6224", // dorado
  druid: "#2f5e2c", // verde musgo
  fighter: "#7a3d1f", // óxido
  monk: "#2a5e66", // turquesa
  paladin: "#7a6a2c", // oro viejo
  ranger: "#3d5a2a", // verde bosque
  rogue: "#1f5e4a", // esmeralda
  sorcerer: "#7a2a36", // rubí
  warlock: "#4e2a6e", // violeta
  wizard: "#24467a", // azul
  artificer: "#5e4a2a", // latón
  "blood-hunter": "#5e1f2a", // granate
};
const NEUTRAL_TONE = "#36403f";

const slug = (id: string) => id.trim().toLowerCase().replace(/\s+/g, "-");

/** Color de la clase para el fondo del avatar sin retrato; sin clase o desconocida, el neutro. */
export function classTone(icon: string | null | undefined): string {
  return (icon && CLASS_TONES[slug(icon)]) || NEUTRAL_TONE;
}

/** Degradado del avatar: el tono de la clase arriba a la izquierda que se apaga hacia el panel. */
export function classGradient(icon: string | null | undefined): string {
  return `linear-gradient(135deg, ${classTone(icon)} 0%, #1d2326 85%)`;
}

/** Nivel total de un personaje (la suma de sus clases), para la insignia del retrato; null sin niveles. */
export function totalLevel(classes: { level: number }[]): number | null {
  const sum = classes.reduce((n, c) => n + Math.max(0, c.level), 0);
  return sum > 0 ? sum : null;
}

/** Texto del progreso de un borrador: «Listo para finalizar» con todos los pasos hechos; si no, «N de M pasos». */
export function draftProgressText(done: number, total: number): string {
  if (total > 0 && done >= total) return "Listo para finalizar";
  return `${done} de ${total} ${total === 1 ? "paso" : "pasos"}`;
}
