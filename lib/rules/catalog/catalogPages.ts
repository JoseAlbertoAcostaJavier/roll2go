// Las páginas de Especies y Clases de la sección Sistemas: agrupar por libro, sacar los rasgos de una descripción y elegir la
// clase pedida cuando está en varios libros. Módulo puro.
import type { Ability, LevelFeature, Pack, Ref } from "@/lib/rules/types";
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

// Rasgos que casi todas las especies comparten o que solo anuncian una elección: dicen poco en la tarjeta
const COMMON_TRAIT = /^(visión en la oscuridad|darkvision|linaje|lineage|ancestr|herencia)/i;
const TAG_MAX_CHARS = 22;

/**
 * Las etiquetas de rasgos de una tarjeta del catálogo: hasta `max` nombres cortos, los propios de la especie primero y los
 * comunes (visión en la oscuridad, la elección de linaje) solo para completar.
 */
export function cardTraits(traits: string[], max = 3): string[] {
  const short = traits.filter((t) => t.length <= TAG_MAX_CHARS);
  const own = short.filter((t) => !COMMON_TRAIT.test(t));
  return [...own, ...short.filter((t) => COMMON_TRAIT.test(t))].slice(0, max);
}

/**
 * La entrada `id` de un tipo (clave `<tipo>:<id>|<libro>`) del libro pedido; sin libro, la de las reglas básicas y si no la
 * primera. null si no hay ninguna (o no está en el libro pedido).
 */
export function pickEntryById(entries: CatalogEntry[], kind: string, id: string, book: string | null, firstBooks: string[]): CatalogEntry | null {
  const prefix = `${kind}:${id.toLowerCase()}|`;
  return pickByBook(entries.filter((e) => e.ref.key.startsWith(prefix)), book, firstBooks);
}

/** La clase `classId` (clave `class:<id>|<libro>`): ver `pickEntryById`. */
export const pickClassEntry = (entries: CatalogEntry[], classId: string, book: string | null, firstBooks: string[]) =>
  pickEntryById(entries, "class", classId, book, firstBooks);

/** La subclase `subclassId` de la clase `classId` (por su clave padre), del libro pedido o de las reglas básicas. */
export function pickSubclassEntry(entries: CatalogEntry[], classId: string, subclassId: string, book: string | null, firstBooks: string[]): CatalogEntry | null {
  const matches = entries.filter((e) => entryIdOf(e.ref.key).toLowerCase() === subclassId.toLowerCase() && !!e.parent && entryIdOf(e.parent.key).toLowerCase() === classId.toLowerCase());
  return pickByBook(matches, book, firstBooks);
}

function pickByBook(matches: CatalogEntry[], book: string | null, firstBooks: string[]): CatalogEntry | null {
  if (book) return matches.find((e) => e.ref.book === book) ?? null;
  return matches.find((e) => firstBooks.includes(e.ref.book)) ?? matches[0] ?? null;
}

/** Los legados de una especie: las entradas cuyo padre es ella (en su mismo libro, si el padre no dice el libro). */
export function lineagesOf<T extends { parent: Ref | null }>(lineages: T[], species: { ref: Ref }): T[] {
  return lineages.filter((l) => l.parent?.key === species.ref.key && (l.parent.book || species.ref.book) === species.ref.book);
}

/**
 * La presentación de una subclase: el rasgo que se llama como ella (5etools guarda ahí su texto) y el resto de rasgos, sin
 * él, para la tabla. `nameOf` da los nombres (inglés y español) de un rasgo; sin él, no hay presentación.
 */
export function splitSubclassIntro(
  features: LevelFeature[], nameOf: (f: LevelFeature) => (string | null | undefined)[], subclassNames: string[],
): { intro: LevelFeature | null; rest: LevelFeature[] } {
  const wanted = subclassNames.filter(Boolean).map((n) => n.toLowerCase());
  const intro = features.find((f) => nameOf(f).some((n) => !!n && wanted.includes(n.toLowerCase()))) ?? null;
  return { intro, rest: features.filter((f) => f !== intro) };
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

/** El id de una entrada en la dirección (`class:barbarian|xphb` → `barbarian`, `subclass:champion|fighter|xphb` → `champion`). */
export const entryIdOf = (key: string) => key.slice(key.indexOf(":") + 1).split("|")[0];
/** El id de una clase en la dirección: ver `entryIdOf`. */
export const classIdOf = entryIdOf;
