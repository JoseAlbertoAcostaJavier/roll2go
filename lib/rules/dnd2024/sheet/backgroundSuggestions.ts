// Ideas del trasfondo para los textos de la pestaña Trasfondo de la ficha. Módulo puro.
import type { SheetTextField } from "@/lib/rules/dnd2024/sheet/textFields";
import type { BackgroundData } from "@/lib/rules/types";

export const SUGGESTION_TITLES = { personality: "Rasgos de personalidad", ideals: "Ideales", bonds: "Vínculos", flaws: "Defectos" } as const;
type ListField = keyof typeof SUGGESTION_TITLES;
const isListField = (f: SheetTextField): f is ListField => Object.hasOwn(SUGGESTION_TITLES, f);

export type FieldSuggestions = { title: string; /** BBCode. */ hint: string; options: string[] };

export function suggestionsFor(data: BackgroundData | undefined, field: SheetTextField): FieldSuggestions | null {
  const s = data?.suggestions;
  const found = field === "specialty" ? s?.specialty && { title: s.specialty.name, hint: s.specialty.text, options: s.specialty.options }
    : isListField(field) ? { title: SUGGESTION_TITLES[field], hint: "", options: s?.[field] ?? [] } : null;
  return found?.options.length ? found : null;
}

/** Posición de la que sale en el dado. */
export const rollSuggestion = (options: string[], random: () => number = Math.random) => Math.floor(random() * options.length);

/** Lo escrito con la sugerencia en una línea más, si no estaba ya. */
export function withSuggestion(current: string, option: string, max: number): string {
  if (current.split("\n").some((l) => l.trim() === option.trim())) return current;
  return (current.trim() ? `${current.trimEnd()}\n${option}` : option).slice(0, max);
}
