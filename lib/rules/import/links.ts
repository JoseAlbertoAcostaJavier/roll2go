// Enlaza una entrada recién convertida con el libro en el que se guarda y con los otros de los que depende. Módulo puro.
import { BOOK_PLACEHOLDER, relinkRefs } from "./normalize";
import type { BrewEntry } from "./brew";
import type { Ref } from "@/lib/rules/types";

/** Dónde está la clase o la especie de la que depende algo, y desde qué nivel da subclase. */
export type ParentTarget = { ref: Ref; minLevel: number };
export type LinkTargets = { refs: ReadonlyMap<string, Ref>; parents: ReadonlyMap<string, ParentTarget> };

type Leveled = { level: number };
type LinkedData = { features?: Leveled[]; spells?: Leveled[]; extraSpells?: Ref[] };

/** `own`: claves que están o van a estar en el libro `bookId`. */
export function linkEntry(e: BrewEntry, { bookId, own, refs, parents }: LinkTargets & { bookId: string; own: ReadonlySet<string> }): { data: unknown; parent: Ref | null } {
  const linked = JSON.parse(relinkRefs(JSON.stringify(e.data), { own, byKey: (k) => refs.get(k), spellByName: () => undefined })) as LinkedData;
  // La lista de una clase nombra las versiones de 2014 y de 2024 de cada conjuro: solo quedan las que existen
  if (linked.extraSpells) linked.extraSpells = linked.extraSpells.filter((r) => r.book !== BOOK_PLACEHOLDER || own.has(r.key));
  const target = e.parent && !own.has(e.parent.key) ? parents.get(e.parent.key) : undefined;
  // Una subclase de 2014 que pasa a la clase de 2024: lo que daba antes llega al elegirla
  if (e.kind === "subclass" && target && target.minLevel > 1) {
    const raise = <T extends Leveled>(list: T[] | undefined) => list?.map((x) => ({ ...x, level: Math.max(x.level, target.minLevel) }));
    if (linked.features) linked.features = raise(linked.features);
    if (linked.spells) linked.spells = raise(linked.spells);
  }
  return {
    data: JSON.parse(JSON.stringify(linked).replaceAll(JSON.stringify(BOOK_PLACEHOLDER), JSON.stringify(bookId))),
    parent: e.parent ? (target?.ref ?? { book: bookId, key: e.parent.key }) : null,
  };
}

/** Si los datos de una entrada nombran otras. */
export const hasLinks = (e: BrewEntry): boolean => JSON.stringify(e.data).includes(BOOK_PLACEHOLDER);

/** Claves de otros libros que nombran los datos de unas entradas. */
export function foreignKeys(entries: BrewEntry[], own: ReadonlySet<string>): string[] {
  const keys = new Set<string>();
  const pattern = new RegExp(`\\{"book":"${BOOK_PLACEHOLDER}","key":("(?:[^"\\\\]|\\\\.)*")\\}`, "g");
  for (const e of entries) for (const m of JSON.stringify(e.data).matchAll(pattern)) keys.add(JSON.parse(m[1]) as string);
  return [...keys].filter((k) => !own.has(k));
}
