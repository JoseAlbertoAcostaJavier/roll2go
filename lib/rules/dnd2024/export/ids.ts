// Identificadores de lo que se exporta a FoundryVTT: los mismos en cada exportación, para poder actualizar sin duplicar.
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Ref } from "@/lib/rules/types";

/** Identificador de una entrada según lo que la da: «libro:clave@origen». */
export const instanceId = (ref: Ref, origin: string): string => `${refKey(ref)}@${origin}`;

/** Devuelve una función que añade «#2», «#3»… a los identificadores repetidos, en orden. */
export function uniqueIds(): (id: string) => string {
  const seen = new Map<string, number>();
  return (id) => {
    const n = (seen.get(id) ?? 0) + 1;
    seen.set(id, n);
    return n === 1 ? id : `${id}#${n}`;
  };
}
