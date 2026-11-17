// Expresiones de dados del lanzador de Inicio («2d6+3»). Pura: la usan la API (/api/roll) y el navegador.

export type DiceExpr = { count: number; sides: number; modifier: number; text: string };

/** Ejemplos de ayuda en el lanzador: todos encajan en la sintaxis que acepta la API. */
export const DICE_EXAMPLES = ["2d6+3", "4d8-1", "3d6"] as const;

/** Lee «NdC±M» (1–99 dados de 2–999 caras y un modificador opcional de hasta 4 cifras); los espacios no cuentan y la
    «d» puede ir en mayúscula. Devuelve null si no encaja. */
export function parseDice(raw: string): DiceExpr | null {
  const text = raw.replace(/\s/g, "");
  const m = /^(\d{1,2})d(\d{1,3})([+-]\d{1,4})?$/i.exec(text);
  if (!m) return null;
  const count = Number(m[1]);
  const sides = Number(m[2]);
  if (count < 1 || count > 99 || sides < 2) return null;
  return { count, sides, modifier: Number(m[3] ?? 0), text: `${count}d${sides}${m[3] ?? ""}` };
}

/** Lo que dice el panel de resultado antes de la primera tirada, según lo que hay escrito en el campo. */
export function idleDiceMessage(raw: string): string {
  if (!raw.trim()) return "Escribe una tirada o elige un dado.";
  const dice = parseDice(raw);
  return dice ? `¡Todo listo! Pulsa Tirar para lanzar ${dice.text}.` : "Formato no válido. Prueba con 1d20, 2d6+3 o 4d8-1.";
}
