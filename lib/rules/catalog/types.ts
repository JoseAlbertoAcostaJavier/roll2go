// Formas del catálogo de reglas que comparten el servidor (lib/server/catalog) y el navegador. Módulo puro.
import type { Ref, SpellData } from "@/lib/rules/types";

export type BookEdition = "2024" | "2014";

export type BookOption = {
  id: string;
  key: string;
  systemId: string;
  name: string;
  license: "own" | "srd" | "official";
  attribution: string;
  /** Edición que declara un libro propio; en los oficiales sale de su sigla (`bookEdition`). */
  edition?: BookEdition | null;
};

export type EntryOption = {
  ref: Ref;
  name: string;
  nameEs: string | null;
  bookName: string;
  /** Edición del libro propio del que sale; en los oficiales va en la clave (`entryIs2024`). */
  edition?: BookEdition;
  srd52: boolean;
  data: unknown;
};

export type CatalogEntry = EntryOption & {
  description: string;
  descriptionEs: string;
  identifier: string;
  /** Página en el libro (5etools); `null` en las entradas sin página o importadas antes de guardarla. */
  page: number | null;
  parent: Ref | null;
  foundry: unknown;
  /** Presentación narrativa (los trasfondos), aparte de las reglas; vacía si no hay. */
  lore?: string;
  loreEs?: string;
  /** Imágenes que ha subido su autor (criaturas). */
  portraitUrl?: string | null;
  imageUrl?: string | null;
};

/** Conjuro del listado de la ficha: con sus datos (sin la mejora) y la línea de resumen, sin la descripción. */
export type SpellOption = EntryOption & { data: SpellData; summary: string };
