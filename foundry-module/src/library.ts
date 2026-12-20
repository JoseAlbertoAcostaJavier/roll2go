// Los compendios de FoundryVTT, en el orden elegido en «Fuentes».
import { normalize } from "./match/aliases";
import { fits, type Indexed, type Library } from "./match/library";
import type { CompendiumDoc, ItemSource } from "./types";

// «system.source» entero: algún compendio antiguo lo guarda como número, y FoundryVTT falla al pedir «system.source.rules»
const FIELDS = ["system.identifier", "system.classIdentifier", "system.source", "system.type.value"];

export function foundryLibrary(packIds: readonly string[]): Library {
  const docs = new Map<string, Promise<CompendiumDoc | null>>();
  // Cada índice, por nombre: se busca una vez por cada cosa del personaje
  let indexes: Promise<Map<string, FoundryIndexEntry[]>[]> | null = null;

  const loadIndexes = () => Promise.all(packIds.flatMap((id) => {
    const pack = game.packs.get(id);
    if (!pack?.visible) return [];
    return [pack.getIndex({ fields: FIELDS }).then((index) => {
      const byName = new Map<string, FoundryIndexEntry[]>();
      for (const e of index) byName.set(normalize(e.name), [...(byName.get(normalize(e.name)) ?? []), e]);
      return byName;
    })];
  }));
  const get = (uuid: string) => {
    if (!docs.has(uuid)) {
      docs.set(uuid, fromUuid(uuid).then((d) => (d ? { uuid, source: d.toObject() as unknown as ItemSource } : null), () => null));
    }
    return docs.get(uuid)!;
  };
  return {
    get,
    async find(query) {
      for (const index of await (indexes ??= loadIndexes())) {
        const found = index.get(query.name)?.find((e) => fits(e as Indexed, query));
        if (found) return get(found.uuid);
      }
      return null;
    },
  };
}
