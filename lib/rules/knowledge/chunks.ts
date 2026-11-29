// Troceado del conocimiento para la búsqueda semántica del Asistente de Rol (RAG). Módulo puro.
// Cada fragmento lleva una cabecera con su origen, para que tenga sentido aunque el modelo solo reciba ese trozo.
import { bbcodeToText } from "@/lib/utils/bbcode";
import type { EntryKind } from "@/lib/rules/types";

/** Largo objetivo de un fragmento: una idea concreta (una regla, un párrafo de un rasgo). */
export const CHUNK_CHARS = 800;
/** Lo que se repite del fragmento anterior, para no cortar una regla justo por la mitad. */
export const CHUNK_OVERLAP = 120;

/** Tipos que se indexan: todo lo que se puede preguntar (las tablas de nombres no). */
export const INDEXED_KINDS: EntryKind[] = [
  "condition", "action", "skill", "spell", "feat", "class", "subclass", "classFeature", "subclassFeature",
  "species", "lineage", "background", "optionalFeature", "item", "monster", "language",
];

export const KIND_LABEL: Record<EntryKind, string> = {
  species: "Especie", lineage: "Linaje", class: "Clase", subclass: "Subclase", classFeature: "Rasgo de clase",
  subclassFeature: "Rasgo de subclase", background: "Trasfondo", feat: "Dote", spell: "Conjuro", item: "Objeto",
  language: "Idioma", skill: "Habilidad", optionalFeature: "Rasgo opcional", nameTable: "Tabla de nombres",
  action: "Acción", monster: "Criatura", condition: "Estado",
};

/**
 * Parte un texto en trozos de unos `max` caracteres: primero por párrafos, y un párrafo demasiado largo por frases.
 * Cada trozo empieza con los últimos `overlap` caracteres del anterior (cortados por palabra).
 */
export function splitText(text: string, max = CHUNK_CHARS, overlap = CHUNK_OVERLAP): string[] {
  const clean = text.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  if (!clean) return [];
  if (clean.length <= max) return [clean];

  // Piezas que caben en `max`: párrafos y, si no caben, sus frases (y, en último caso, cortes duros)
  const pieces: string[] = [];
  for (const para of clean.split(/\n\n+/)) {
    if (para.length <= max) { pieces.push(para); continue; }
    for (const sentence of para.split(/(?<=[.!?:;])\s+/)) {
      for (let i = 0; i < sentence.length; i += max) pieces.push(sentence.slice(i, i + max));
    }
  }

  const chunks: string[] = [];
  let current = "";
  for (const piece of pieces) {
    if (current && current.length + 2 + piece.length > max) {
      chunks.push(current);
      // slice(-0) devolvería el texto entero: sin solapamiento, el siguiente empieza vacío
      const tail = overlap > 0 ? current.slice(-overlap) : "";
      const cut = tail.indexOf(" ");
      current = cut >= 0 ? tail.slice(cut + 1) : "";
    }
    current = current ? `${current}\n\n${piece}` : piece;
  }
  if (current) chunks.push(current);
  return chunks;
}

export type ChunkSource = {
  kind: EntryKind;
  name: string;
  nameEs: string | null;
  bookName: string;
  description: string;
  descriptionEs: string;
  /** Entrada de la que depende (la clase de un rasgo, la subclase de su rasgo, la especie de un linaje), ya con los dos nombres. */
  parentName?: string | null;
  /** Nivel al que se obtiene (rasgos de clase y subclase). */
  level?: number | null;
};

const both = (name: string, nameEs: string | null) => (nameEs && nameEs !== name ? `${nameEs} (${name})` : name);

/** Nombre en los dos idiomas: «Guerrero (Fighter)», o solo el original si no hay traducción. */
export const bilingualName = both;

/**
 * Cabecera de los fragmentos de una entrada: «Conjuro: Bola de fuego (Fireball) — Manual del Jugador 2024». Los rasgos
 * llevan su clase y nivel («Rasgo de clase de Guerrero (Fighter), nivel 5: …»): sin ellos, una pregunta como «¿cuántos
 * ataques hace un guerrero de nivel 5?» no se parece al rasgo, cuyo texto no nombra ni la clase ni el nivel.
 */
export function chunkHeader(e: Pick<ChunkSource, "kind" | "name" | "nameEs" | "bookName" | "parentName" | "level">): string {
  const of = e.parentName ? ` de ${e.parentName}` : "";
  const level = e.level ? `, nivel ${e.level}` : "";
  return `${KIND_LABEL[e.kind]}${of}${level}: ${both(e.name, e.nameEs)} — ${e.bookName}`;
}

/** Fragmentos de una entrada del catálogo (el texto en español si lo hay), con su cabecera delante. */
export function entryChunks(e: ChunkSource): string[] {
  const body = bbcodeToText(e.descriptionEs || e.description || "");
  const header = chunkHeader(e);
  const parts = splitText(body);
  return (parts.length ? parts : [""]).map((p) => (p ? `${header}\n${p}` : header));
}
