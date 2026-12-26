// Las direcciones de las páginas de detalle de la sección Sistemas (especies, clases y subclases), al estilo de Nivel20: el
// contenido del SRD con su nombre en español («/species/draconido») y el de los demás libros con la sigla del libro delante
// («/species/xge-…»). Módulo puro.
import type { Ref } from "@/lib/rules/types";
import { entryIdOf } from "./catalogPages";

/** Id de libro → su sigla en minúsculas («xphb»); cadena vacía en los libros de usuario, que no tienen sigla. */
export type BookKeys = Map<string, string>;

type Sluggable = { ref: Ref; name: string; nameEs?: string | null; srd52: boolean };

/** Texto en forma de dirección: sin tildes (la ñ queda en n), en minúsculas y con guiones entre palabras. */
export function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Lo que va delante del nombre en las entradas que no son del SRD: la sigla del libro o, sin ella, su id. */
export const bookPrefix = (bookId: string, keys: BookKeys) => keys.get(bookId) || bookId;

// Del SRD: marcada `srd52` y de un libro oficial (con sigla); los libros de usuario siempre llevan prefijo
const isSrd = (e: Sluggable, keys: BookKeys) => e.srd52 && !!keys.get(e.ref.book);

// Final del id de lo escrito a mano («monster:orco|69…a1b2c3» → «a1b2c3»): su autor puede repetir un nombre, o cambiarlo
const writtenId = (key: string) => /\|[0-9a-f]{18}([0-9a-f]{6})$/.exec(key)?.[1] ?? null;
/** Si la escribió a mano su autor (en español), en vez de venir de una importación. */
export const isWritten = (key: string) => writtenId(key) !== null;

/** El segmento de la dirección de una entrada: «draconido» si es del SRD, «xge-nombre» si no; lo escrito a mano acaba en su id. */
export function entrySlug(e: Sluggable, keys: BookKeys): string {
  const base = slugify(e.nameEs || e.name) || slugify(entryIdOf(e.ref.key));
  const id = writtenId(e.ref.key);
  return isSrd(e, keys) ? base : `${bookPrefix(e.ref.book, keys)}-${base}${id ? `-${id}` : ""}`;
}

/* Otras formas que llevan a la misma entrada: su nombre en inglés o su id de 5etools (las direcciones de antes y las de
   cuando aún no tenía traducción), y el id del libro en lugar de la sigla. */
function aliases(e: Sluggable, keys: BookKeys): string[] {
  const bases = [slugify(e.nameEs || e.name), slugify(e.name), slugify(entryIdOf(e.ref.key))].filter(Boolean);
  const prefixes = [keys.get(e.ref.book), e.ref.book].filter((p): p is string => !!p);
  return [
    ...(isSrd(e, keys) ? bases : []),
    ...prefixes.flatMap((p) => bases.map((b) => `${p}-${b}`)),
  ];
}

export type SlugMatch<T> = { entry: T; canonical: boolean };

/**
 * La entrada a la que lleva `slug` entre `entries`. `canonical` es false si se llegó por otra forma (la dirección en inglés o la
 * de antes de traducirla): la página debe redirigir a `entrySlug`. Si dos entradas comparten dirección, gana la de `firstBooks`
 * (las reglas básicas).
 */
export function findBySlug<T extends Sluggable>(entries: T[], slug: string, keys: BookKeys, firstBooks: string[]): SlugMatch<T> | null {
  const wanted = slug.toLowerCase();
  const pick = (matches: T[]) => matches.find((e) => firstBooks.includes(e.ref.book)) ?? matches[0];
  const exact = entries.filter((e) => entrySlug(e, keys) === wanted);
  if (exact.length) return { entry: pick(exact), canonical: true };
  const other = entries.filter((e) => {
    // Lo escrito a mano se reconoce por su libro y su id, aunque haya cambiado de nombre
    const id = writtenId(e.ref.key);
    return id ? wanted.startsWith(`${bookPrefix(e.ref.book, keys)}-`) && wanted.endsWith(`-${id}`) : aliases(e, keys).includes(wanted);
  });
  return other.length ? { entry: pick(other), canonical: false } : null;
}

/** Los parámetros de una dirección que se conservan al redirigir a la nueva (todos menos `book`, que ya va en el segmento). */
export function keptQuery(sp: Record<string, string | string[] | undefined>): string {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(sp)) {
    if (k === "book" || v === undefined) continue;
    for (const value of Array.isArray(v) ? v : [v]) params.append(k, value);
  }
  const s = params.toString();
  return s ? `?${s}` : "";
}

const base = (system: string) => `/systems/${encodeURIComponent(system)}`;

/** Dirección del detalle de una especie. */
export const speciesHref = (system: string, e: Sluggable, keys: BookKeys) => `${base(system)}/species/${entrySlug(e, keys)}`;
/** Dirección del detalle de una criatura. */
export const monsterHref = (system: string, e: Sluggable, keys: BookKeys) => `${base(system)}/bestiary/${entrySlug(e, keys)}`;
/** Dirección del detalle de una clase. */
export const classHref = (system: string, e: Sluggable, keys: BookKeys) => `${base(system)}/classes/${entrySlug(e, keys)}`;
/** Dirección del detalle de una subclase, dentro de la de su clase (`classSlug`, de `entrySlug`). */
export const subclassHref = (system: string, classSlug: string, e: Sluggable, keys: BookKeys) =>
  `${base(system)}/classes/${classSlug}/${entrySlug(e, keys)}`;

/** Página de un elemento de un libro propio. Va por ids: su nombre puede cambiar. */
export const entryHref = (system: string, bookId: string, entryId: string) => `${base(system)}/books/${bookId}/entries/${entryId}`;
