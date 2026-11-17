// Libros de «Prepara tu personaje»: procedencia, edición y la lista agrupada con los marcados primero. Módulo puro.
import { normalizeName } from "@/lib/rules/schemas";
import { isBook2024 } from "@/lib/rules/dnd2024/optionFilters";
import type { BookOption } from "./types";

export type BookOrigin = "official" | "thirdParty" | "srd" | "own";

export const BOOK_ORIGIN_LABEL: Record<BookOrigin, string> = {
  official: "Oficiales",
  thirdParty: "De terceros",
  srd: "Reglas libres (SRD)",
  own: "Tus libros",
};
const ORDER: BookOrigin[] = ["official", "thirdParty", "srd", "own"];

/** Procedencia: los de terceros se importan como oficiales, pero llevan la atribución de sus autores. */
export function bookOrigin(b: Pick<BookOption, "license" | "attribution">): BookOrigin {
  if (b.license === "own") return "own";
  if (b.license === "srd") return "srd";
  return b.attribution.trim() ? "thirdParty" : "official";
}

/** Edición de reglas para la que está pensado (los libros propios no la declaran). */
export function bookEdition(b: Pick<BookOption, "key" | "license">): "2024" | "2014" | null {
  if (b.license === "own" || !b.key) return null;
  return isBook2024(b.key) ? "2024" : "2014";
}

const byName = (a: BookOption, b: BookOption) => a.name.localeCompare(b.name, "es");

/**
 * La lista del diálogo: los marcados (para el resumen de arriba, sin buscar) y los libros por procedencia, sin grupos
 * vacíos. Los marcados siguen en su grupo: al marcar uno no se mueve de sitio (ni pierde el foco). La búsqueda filtra
 * por nombre o sigla.
 */
export function groupBooks(books: BookOption[], picked: string[], query = "") {
  const q = normalizeName(query.trim());
  const matches = (b: BookOption) => !q || normalizeName(b.name).includes(q) || normalizeName(b.key).includes(q);
  const chosen = new Set(picked);
  const selected = books.filter((b) => chosen.has(b.id)).sort(byName);
  const shown = books.filter(matches);
  const groups = ORDER.map((origin) => {
    const list = shown.filter((b) => bookOrigin(b) === origin).sort(byName);
    return { origin, label: BOOK_ORIGIN_LABEL[origin], books: list, picked: list.filter((b) => chosen.has(b.id)).length };
  }).filter((g) => g.books.length > 0);
  return { selected, groups, matches: shown.length };
}
