// Descripción de un trasfondo para la pestaña Trasfondo de la ficha. Módulo puro.

// Datos que la ficha ya muestra traducidos y ordenados (mejoras, dote, habilidades, herramientas): la descripción los repite
// en una lista, en inglés (5etools) o en su traducción
const DUPLICATED =
  /^\[\*\]\s*\[b\](Ability Scores|Feat|Skill Proficiencies|Tool Proficienc(?:y|ies)|Puntuaciones de característica|Dote|Competencias? en habilidades|Competencias? con herramientas)[.:]?\[\/b\]/i;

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
