// Descripción de un trasfondo. Módulo puro.
import type { BackgroundData } from "@/lib/rules/types";

// Datos que la ficha ya muestra traducidos y ordenados (mejoras, dote, habilidades, herramientas): la descripción los repite
// en una lista, en inglés (5etools) o en su traducción
const DUPLICATED =
  /^\[\*\]\s*\[b\](Ability Scores|Feat|Skill Proficiencies|Tool Proficienc(?:y|ies)|Puntuaciones de característica|Dote|Competencias? en habilidades|Competencias? con herramientas)[.:]?\[\/b\]/i;

/** El texto de un trasfondo con su rasgo (el de los de 2014 escrito a mano) al final, como lo llevan los importados. */
export const withFeature = (text: string, feature: BackgroundData["feature"]) =>
  feature ? [text, `[b]${feature.name}.[/b] ${feature.text}`].filter(Boolean).join("\n\n") : text;

/**
 * La descripción sin los elementos de lista que repiten los datos del trasfondo (el resto, como el equipo, se queda). Si la
 * lista queda vacía, se quita entera.
 */
export function withoutBackgroundFacts(bbcode: string): string {
  return bbcode
    .split("\n")
    .filter((line) => !DUPLICATED.test(line.trim()))
    .join("\n")
    .replace(/\[list\]\s*\[\/list\]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
