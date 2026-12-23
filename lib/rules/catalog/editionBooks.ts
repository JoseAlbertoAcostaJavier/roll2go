// Libros que el Asistente de Rol consulta en una conversación de D&D 2024. Módulo puro.
import { bookEdition } from "./bookGroups";
import type { BookOption } from "./types";

export type BookInfo = Pick<BookOption, "id" | "key" | "license" | "edition">;

/** Libros activados expresamente: los que permite la campaña (si los limita), los que comparte su director y los elegidos
 *  en los personajes. */
export function activatedBookIds(
  campaign: { restrictBooks?: boolean; allowedBooks?: string[]; sharedBooks?: string[] } | null,
  characters: { books?: string[] }[],
): string[] {
  return [
    ...(campaign?.restrictBooks ? campaign.allowedBooks ?? [] : []),
    ...(campaign?.sharedBooks ?? []),
    ...characters.flatMap((c) => c.books ?? []),
  ];
}

/**
 * De los libros que el usuario puede usar, los de la edición 2024 (también los propios que no digan otra cosa), más los
 * anteriores (Manual del Jugador 2014, Xanathar, Tasha…) solo si están activados expresamente en su campaña o en uno de
 * sus personajes. Así el modelo no mezcla reglas de 2014 con las de 2024 («Tradición arcana» a nivel 2 del mago).
 */
export function booksForEdition2024(usable: string[], info: BookInfo[], activated: string[]): string[] {
  const byId = new Map(info.map((b) => [b.id, b]));
  const on = new Set(activated);
  return usable.filter((id) => {
    const b = byId.get(id);
    if (!b) return on.has(id);
    return (bookEdition(b) ?? (b.license === "own" ? "2024" : null)) === "2024" || on.has(id);
  });
}
