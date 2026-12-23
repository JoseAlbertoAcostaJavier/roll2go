// Datos de la página Libros de reglas de Sistemas: cada libro con su tipo de contenido y lo que trae. Módulo puro.
import { bookEdition, bookOrigin } from "./bookGroups";
import { matchesTextSearch } from "./search";
import { slugify } from "./slugs";
import type { BookOption } from "./types";
import type { EntryKind } from "@/lib/rules/types";
import type { BookAccess } from "@/lib/shared/bookAccess";

/** Libro con su presentación, quién lo creó (los caseros), su acceso y cuántas entradas trae de cada tipo (sin las sustituidas). */
export type BookSummary = BookOption & {
  description: string;
  visibility: BookAccess;
  author: { id: string; name: string; username: string } | null;
  counts: Partial<Record<EntryKind, number>>;
  imageUrl: string | null;
  archived: boolean;
  /** Con contenido importado: no puede dejar de ser privado. */
  imported: boolean;
};

/** Tipo de contenido, como en Nivel20: las Reglas básicas, lo oficial, lo de terceros (lleva sus autores) y lo casero (de un usuario). */
export type BookType = "basic" | "official" | "thirdParty" | "homebrew";
export const BOOK_TYPES: Record<BookType, { label: string; hint: string }> = {
  basic: { label: "Reglas básicas", hint: "Las reglas de juego básicas, siempre disponibles para cualquier personaje o campaña." },
  official: { label: "Contenido oficial", hint: "Contenido oficial del sistema gestionado por Roll2Go." },
  thirdParty: { label: "Contenido de terceros", hint: "Contenido publicado por otras editoriales, con sus autores." },
  homebrew: { label: "Contenido casero", hint: "Contenido creado y gestionado por un usuario, que asume la responsabilidad del mismo." },
};

/** `core`: ids de los libros de reglas básicas. */
export function bookType(b: Pick<BookOption, "id" | "license" | "attribution">, core: string[]): BookType {
  if (core.includes(b.id) || b.license === "srd") return "basic";
  const origin = bookOrigin(b);
  return origin === "own" ? "homebrew" : origin === "thirdParty" ? "thirdParty" : "official";
}

/** Lo que se cuenta y se lista de un libro, en este orden: [tipo, singular, plural]. Los rasgos de clase y subclase van dentro
 *  de su clase; las habilidades y las tablas de nombres, dentro de otras entradas. */
export const BOOK_CONTENTS: [EntryKind, string, string][] = [
  ["class", "clase", "clases"], ["subclass", "subclase", "subclases"], ["species", "especie", "especies"],
  ["lineage", "legado", "legados"], ["background", "trasfondo", "trasfondos"], ["feat", "dote", "dotes"],
  ["optionalFeature", "rasgo opcional", "rasgos opcionales"], ["spell", "conjuro", "conjuros"], ["item", "objeto", "objetos"],
  ["monster", "criatura", "criaturas"], ["condition", "estado", "estados"], ["action", "acción", "acciones"],
  ["language", "idioma", "idiomas"],
];

/** «12 clases · 391 conjuros» (los tipos que no trae se omiten); `limit`: cuántos tipos como mucho. */
export function contentsLine(counts: BookSummary["counts"], limit = Infinity): string {
  const parts = BOOK_CONTENTS.flatMap(([kind, one, many]) => {
    const n = counts[kind] ?? 0;
    return n ? [`${n.toLocaleString("es-ES")} ${n === 1 ? one : many}`] : [];
  });
  return parts.length > limit ? `${parts.slice(0, limit).join(" · ")}…` : parts.join(" · ");
}

/** Unos pocos nombres de ejemplo, repartidos por la lista: «como Bardo, Mago y Pícaro, entre otros». */
export function sampleNames(names: string[], max = 3): string {
  if (names.length <= max) return names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : (names[0] ?? "");
  const step = names.length / max;
  const picked = Array.from({ length: max }, (_, i) => names[Math.floor(i * step + step / 2)]);
  return `como ${picked.join(", ")}, entre otros`;
}

/** Dirección de un libro: su sigla en minúsculas («xphb»); los de usuario, que no tienen, su id. */
export const bookSlug = (b: Pick<BookOption, "id" | "key">) => (b.key ? slugify(b.key) : b.id);

export const EDITION_LABEL = { 2024: "Reglas de 2024", 2014: "Reglas de 2014" } as const;

export type BookFilter = { q: string; type: BookType | "mine" | "" };

/** Libros que se enseñan (con algo que listar), filtrados y en orden: las Reglas básicas primero y luego por nombre.
    Los propios salen aunque estén vacíos; los archivados, solo en «Creados por mí», que necesita `userId`. */
export function filterBooks(books: BookSummary[], core: string[], f: BookFilter, userId: string | null): BookSummary[] {
  const isMine = (b: BookSummary) => !!userId && b.author?.id === userId;
  return books
    .filter((b) => contentsLine(b.counts) || isMine(b))
    .filter((b) => (f.type === "mine" ? isMine(b) : !b.archived && (!f.type || bookType(b, core) === f.type)))
    .filter((b) => matchesTextSearch(f.q, b.name, b.key, b.author?.name))
    .sort((a, b) => Number(core.includes(b.id)) - Number(core.includes(a.id)) || a.name.localeCompare(b.name, "es"));
}

export { bookEdition };
