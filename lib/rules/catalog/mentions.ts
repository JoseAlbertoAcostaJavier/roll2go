// Entradas del catálogo que se mencionan por su nombre en un texto (la pregunta al Asistente de Rol). Módulo puro.
import { normalizeName } from "@/lib/rules/schemas";
import type { EntryKind, Ref } from "@/lib/rules/types";

export type NameRow = { ref: Ref; kind: EntryKind; name: string; nameEs: string | null };

/* Si dos entradas se llaman igual (un conjuro y un objeto, o el mismo conjuro en dos libros), gana el tipo que más se
   pregunta; a igual tipo, la que llega antes (quien llama pone primero los libros básicos). */
const KIND_PRIORITY: EntryKind[] = [
  "condition", "action", "spell", "feat", "class", "subclass", "species", "lineage", "background", "optionalFeature", "item", "monster",
];
const rank = (k: EntryKind) => {
  const i = KIND_PRIORITY.indexOf(k);
  return i === -1 ? KIND_PRIORITY.length : i;
};

// Nombres tan cortos que aparecerían por casualidad en cualquier frase («Luz», «Ojo»): no se buscan
const MIN_NAME_LENGTH = 4;

/** Minúsculas, sin tildes y solo letras y números separados por un espacio, con un espacio a cada lado. */
export const searchable = (s: string) => ` ${normalizeName(s).replace(/[^\p{L}\p{N}]+/gu, " ").trim()} `;

/**
 * Entradas cuyo nombre (en español o en inglés) aparece como palabra o frase completa en `text`, también en plural
 * («elfos», «bolas de fuego» no: solo la última palabra). Los nombres contenidos en otro más largo que también aparece
 * se descartan («Fuego» dentro de «Bola de fuego»). Devuelve como mucho `max`, primero las de nombre más largo.
 */
export function findMentions(text: string, rows: NameRow[], max = 3): NameRow[] {
  const haystack = searchable(text);
  if (haystack.trim().length < MIN_NAME_LENGTH) return [];

  const best = new Map<string, NameRow>();
  for (const row of rows) {
    for (const raw of [row.nameEs, row.name]) {
      if (!raw) continue;
      const name = searchable(raw).trim();
      if (name.length < MIN_NAME_LENGTH) continue;
      const prev = best.get(name);
      if (!prev || rank(row.kind) < rank(prev.kind)) best.set(name, row);
    }
  }

  const found: { name: string; row: NameRow }[] = [];
  for (const [name, row] of best) {
    if ([` ${name} `, ` ${name}s `, ` ${name}es `].some((n) => haystack.includes(n))) found.push({ name, row });
  }
  found.sort((a, b) => b.name.length - a.name.length);

  const kept: { name: string; row: NameRow }[] = [];
  for (const f of found) {
    if (kept.some((k) => k.row.ref.key === f.row.ref.key && k.row.ref.book === f.row.ref.book)) continue;
    if (kept.some((k) => ` ${k.name} `.includes(` ${f.name} `))) continue;
    kept.push(f);
    if (kept.length === max) break;
  }
  return kept.map((k) => k.row);
}
