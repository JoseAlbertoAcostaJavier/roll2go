import { normalizeName } from "@/lib/rules/schemas";

const CONNECTORS = new Set(["de", "del", "el", "la", "los", "las", "un", "una", "of", "the", "a", "an", "s"]);

/** Palabras parciales, sin tildes y sin depender del orden o la puntuación. */
export function searchTerms(query: string): string[] {
  const folded = normalizeName(query).trim();
  if (!folded) return [];
  const words = folded.match(/\+\d+|[\p{L}\p{N}]+/gu) ?? [folded];
  const meaningful = words.filter((word) => !CONNECTORS.has(word));
  return [...new Set(meaningful.length ? meaningful : words)];
}

export function matchesTextSearch(query: string, ...texts: (string | null | undefined)[]): boolean {
  const haystack = normalizeName(texts.filter(Boolean).join(" "));
  return searchTerms(query).every((word) => haystack.includes(word));
}

/** Nombres exactos primero; después prefijos y, finalmente, palabras dispersas. */
export function searchScore(query: string, ...names: (string | null | undefined)[]): number {
  const q = searchTerms(query).join(" ");
  if (!q) return 0;
  return Math.min(...names.filter((name): name is string => !!name).map((name) => {
    const text = searchTerms(name).join(" ");
    return text === q ? 0 : text.startsWith(q) ? 1 : text.includes(q) ? 2 : 3;
  }), 3);
}
