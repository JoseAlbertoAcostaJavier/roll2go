// Las páginas de Especies y Clases de la sección Sistemas: agrupar por libro, sacar los rasgos de una descripción y elegir la
// clase pedida cuando está en varios libros. Módulo puro.
import type { Ability, Pack, Ref } from "@/lib/rules/types";
import { parseBbcode, plainText } from "@/lib/utils/bbcode";
import type { CatalogEntry } from "./types";

export type BookGroup<T> = { bookId: string; bookName: string; entries: T[] };

type Grouped = { ref: { book: string }; bookName: string; name: string; nameEs?: string | null };
const label = (e: { name: string; nameEs?: string | null }) => e.nameEs ?? e.name;

/**
 * Un grupo por libro con entradas, en el orden de `books` con los de `firstBooks` delante; las entradas de libros que no
 * están en `books` se descartan. Cada grupo, por nombre en español.
 */
export function groupByBook<T extends Grouped>(entries: T[], books: string[], firstBooks: string[]): BookGroup<T>[] {
  const order = [...books.filter((b) => firstBooks.includes(b)), ...books.filter((b) => !firstBooks.includes(b))];
  return order.flatMap((bookId) => {
    const inBook = entries.filter((e) => e.ref.book === bookId).sort((a, b) => label(a).localeCompare(label(b), "es"));
    return inBook.length ? [{ bookId, bookName: inBook[0].bookName, entries: inBook }] : [];
  });
}

// «[b]Nombre.[/b] texto» al principio de un párrafo (los títulos de tabla no llevan punto)
const TRAIT = /^\[b\]([^[\]]+?)\.\[\/b\](?=\s|$)/;

/**
 * Nombres de los rasgos de una descripción en BBCode: sus títulos en negrita, en orden y sin repetir. Sin las opciones de
 * linaje que algunas especies describen dentro (las que llevan paréntesis o empiezan por el nombre de la especie, `own`).
 */
export function traitNames(description: string, own = ""): string[] {
  const prefix = own.trim().toLowerCase();
  const names = description.split(/\n{2,}/)
    .flatMap((p) => TRAIT.exec(p.trim())?.[1].trim() ?? [])
    .filter((n) => !n.includes("(") && !(prefix && n.toLowerCase().startsWith(`${prefix} `)));
  return [...new Set(names)];
}

/**
 * La clase `classId` (clave `class:<id>|<libro>`) del libro pedido; sin libro, la de las reglas básicas y si no la primera.
 * null si no hay ninguna (o no está en el libro pedido).
 */
export function pickClassEntry(entries: CatalogEntry[], classId: string, book: string | null, firstBooks: string[]): CatalogEntry | null {
  const prefix = `class:${classId.toLowerCase()}|`;
  const matches = entries.filter((e) => e.ref.key.startsWith(prefix));
  if (book) return matches.find((e) => e.ref.book === book) ?? null;
  return matches.find((e) => firstBooks.includes(e.ref.book)) ?? matches[0] ?? null;
}

const COPPER_PER_GOLD = 100;
const join = (parts: string[], word: string) =>
  parts.length < 2 ? (parts[0] ?? "") : `${parts.slice(0, -1).join(", ")} ${word} ${parts[parts.length - 1]}`;

/** Una opción de equipo inicial en texto: objetos (con «N ×» si son varios), monedas en po y elecciones. */
export function equipmentOptionText(packs: Pack[], nameOf: (ref: Ref) => string): string {
  const parts = packs.flatMap((p) => {
    if (p.displayName) return [p.displayName];
    if (p.ref) return [`${p.quantity && p.quantity > 1 ? `${p.quantity} × ` : ""}${nameOf(p.ref)}`];
    if (p.choose) return [p.choose.label];
    if (p.value) return [`${(p.value / COPPER_PER_GOLD).toLocaleString("es-ES")} po`];
    return [];
  });
  return join(parts, "y");
}

/** Requisito de multiclase: «Fuerza 13», «Fuerza 13 o Destreza 13» (con `any`) o «… y …». */
export function multiclassText(req: { abilities: Ability[]; any: boolean }, abilityName: Record<Ability, string>): string {
  const parts = req.abilities.map((a) => `${abilityName[a]} 13`);
  return parts.length ? join(parts, req.any ? "o" : "y") : "—";
}

const SUMMARY_MAX = 180;

/** Resumen de un rasgo para la tabla de clase: su primera frase en texto llano, recortada si es muy larga. */
export function featureSummary(bbcode: string): string {
  const text = plainText(parseBbcode(bbcode)).replace(/\s+/g, " ").trim();
  if (!text) return "";
  // La primera frase, sin cortar en el punto de un título («Furia. Puedes…»)
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text];
  const first = sentences[0].trim().split(" ").length <= 4 && sentences[1] ? `${sentences[0].trim()} ${sentences[1].trim()}` : sentences[0].trim();
  return first.length <= SUMMARY_MAX ? first : `${first.slice(0, SUMMARY_MAX).replace(/\s+\S*$/, "")}…`;
}

/** El id de una clase en la dirección (`class:barbarian|xphb` → `barbarian`). */
export const classIdOf = (key: string) => key.slice(key.indexOf(":") + 1, key.indexOf("|"));
