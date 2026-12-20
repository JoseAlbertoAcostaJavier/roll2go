// Lo que el emparejador necesita de los compendios. Aquí, la versión en memoria, para las pruebas; la de FoundryVTT está en
// `src/library.ts`.
import type { CompendiumDoc, Rec } from "../types";
import { normalize } from "./aliases";

/** `subtype`: `system.type.value` de los rasgos («class», «race», «feat»). `name`, ya normalizado. */
export type Query = { types: readonly string[]; name: string; subtype?: string; classIdentifier?: string };
export interface Library {
  find(query: Query): Promise<CompendiumDoc | null>;
  get(uuid: string): Promise<CompendiumDoc | null>;
}

/** Los campos por los que se busca, del índice de un compendio o de un documento entero. */
export type Indexed = { name: string; type: string; system?: { identifier?: string; classIdentifier?: string; source?: { rules?: string }; type?: { value?: string } } };

/** Si un documento responde a la búsqueda. Solo valen las reglas de 2024. */
export const fits = (d: Indexed, q: Query): boolean => q.types.includes(d.type) && normalize(d.name) === q.name
  && d.system?.source?.rules === "2024"
  && (q.subtype === undefined || d.system.type?.value === q.subtype)
  && (q.classIdentifier === undefined || d.system.classIdentifier === q.classIdentifier);

export const memoryLibrary = (docs: CompendiumDoc[]): Library => ({
  find: async (q) => docs.find((d) => fits(d.source as Indexed & { system: Rec }, q)) ?? null,
  get: async (uuid) => docs.find((d) => d.uuid === uuid) ?? null,
});
