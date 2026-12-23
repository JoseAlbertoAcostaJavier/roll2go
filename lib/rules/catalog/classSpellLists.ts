// Lista de conjuros de una clase importada: la guarda la propia clase (`extraSpells`) y se une a los conjuros al leerlos, para
// no escribir en los libros de los que salen. Módulo puro.
import type { ClassData, Ref } from "@/lib/rules/types";

const idOf = (r: Ref) => `${r.book}:${r.key}`;

/** Qué clases añaden cada conjuro («libro:clave» → identificadores de clase). */
export function extraListsOf(classes: { identifier: string; data: Pick<ClassData, "extraSpells"> }[]): Map<string, string[]> {
  const lists = new Map<string, string[]>();
  for (const { identifier, data } of classes) {
    if (!identifier) continue;
    for (const spell of data.extraSpells ?? []) {
      const ids = lists.get(idOf(spell));
      if (!ids) lists.set(idOf(spell), [identifier]);
      else if (!ids.includes(identifier)) ids.push(identifier);
    }
  }
  return lists;
}

/** Los conjuros con esas clases añadidas a las suyas; lo demás sale igual y el original no se modifica. */
export function withExtraLists<T extends { ref: Ref; data: unknown }>(entries: T[], lists: ReadonlyMap<string, string[]>): T[] {
  if (!lists.size) return entries;
  return entries.map((e) => {
    const extra = lists.get(idOf(e.ref));
    if (!extra) return e;
    const data = e.data as { classes?: string[] };
    return { ...e, data: { ...data, classes: [...new Set([...(data.classes ?? []), ...extra])] } };
  });
}
