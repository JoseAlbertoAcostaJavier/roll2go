// Libros que el Asistente de Rol consulta en una conversación de D&D 2024. Módulo puro.
import { isBook2024 } from "@/lib/rules/dnd2024/optionFilters";

export type BookInfo = { id: string; key: string; license: "own" | "srd" | "official" };

/**
 * De los libros que el usuario puede usar, los de la edición 2024: los de 2024 y los propios del usuario, más los
 * anteriores (Manual del Jugador 2014, Xanathar, Tasha…) solo si están activados expresamente en su campaña o en uno de
 * sus personajes. Así el modelo no mezcla reglas de 2014 con las de 2024 («Tradición arcana» a nivel 2 del mago).
 */
export function booksForEdition2024(usable: string[], info: BookInfo[], activated: string[]): string[] {
  const byId = new Map(info.map((b) => [b.id, b]));
  const on = new Set(activated);
  return usable.filter((id) => {
    const b = byId.get(id);
    if (!b) return on.has(id);
    return b.license === "own" || isBook2024(b.key) || on.has(id);
  });
}
