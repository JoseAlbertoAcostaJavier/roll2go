/* Pertinencia simple de un texto para una pregunta, sin embeddings: palabras de la pregunta (sin tildes, de 4 letras o
   más y sin las vacías) que aparecen en el texto. Sirve para elegir qué entradas del diario o del foro de una campaña
   van al asistente cuando no caben todas. */

const STOP = new Set([
  "como", "cual", "cuales", "cuando", "donde", "esta", "este", "esto", "estos", "estas", "para", "pero", "porque", "puedo",
  "puede", "sobre", "tiene", "tengo", "todo", "todos", "una", "unos", "unas", "que", "quien", "quienes", "hace", "hacer",
  "hizo", "fue", "fueron", "eran", "algo", "muy", "mas", "menos", "desde", "hasta", "entre", "segun", "campana",
]);

export const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Palabras con significado de una pregunta (sin tildes ni repetidas). */
export function keywords(question: string): string[] {
  return [...new Set(fold(question).match(/[a-z0-9ñ]{4,}/g) ?? [])].filter((w) => !STOP.has(w));
}

/** Cuántas palabras de la pregunta aparecen en el texto (también como comienzo de palabra: «dragon» → «dragones»). */
export function relevance(text: string, words: string[]): number {
  if (!words.length) return 0;
  const t = fold(text);
  return words.reduce((n, w) => n + (new RegExp(`\\b${w}`).test(t) ? 1 : 0), 0);
}

/**
 * Ordena por pertinencia (y, a igualdad, por el orden de entrada, que debe ir del más reciente al más antiguo) y se
 * queda con los que caben en `maxChars`. Los `keepFirst` primeros de la entrada van siempre (lo más reciente).
 */
export function pickRelevant<T>(items: T[], textOf: (t: T) => string, question: string, maxChars: number, keepFirst = 0): T[] {
  const words = keywords(question);
  const scored = items.map((item, i) => ({ item, i, score: relevance(textOf(item), words) }));
  const first = scored.slice(0, keepFirst);
  const rest = scored.slice(keepFirst).sort((a, b) => b.score - a.score || a.i - b.i);
  const out: { item: T; i: number }[] = [];
  let total = 0;
  for (const s of [...first, ...rest]) {
    const len = textOf(s.item).length;
    if (total + len > maxChars) continue;
    total += len;
    out.push(s);
  }
  // Se devuelven en su orden original (cronológico inverso) para leerse con sentido
  return out.sort((a, b) => a.i - b.i).map((s) => s.item);
}
