// Lo que el servidor cuenta de un archivo de 5etools antes de importarlo, para la pantalla de revisión.
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { BrewSourceInfo, ImportProblem, ImportUnit } from "@/lib/rules/import/brew";
import type { CollectionItem } from "@/lib/rules/import/collection";
import type { BookAccess } from "@/lib/shared/bookAccess";

/** Cómo queda una unidad respecto a lo que ya hay en el libro. */
export type UnitState = "new" | "changed" | "conflict" | "same" | "blocked";

export type PreviewUnit = ImportUnit & {
  state: UnitState;
  /** Marcada al abrir la revisión. */
  checked: boolean;
  /** Su clase o especie viene en el archivo y no está en ningún otro sitio: van juntas. */
  needsParent: boolean;
  /** Por qué no se puede importar (`blocked`). */
  reason?: string;
};

export type ImportTarget = { id: string; name: string; edition: BookEdition | null; visibility: BookAccess };

export type ImportPreview = {
  fileName: string;
  /** Qué versión se ha revisado, si sale de la colección; vacío en un archivo subido. */
  hash: string;
  sources: BrewSourceInfo[];
  /** Reglas que declara el archivo; `null` si no lo dice. */
  edition: BookEdition | null;
  /** Libros propios en los que se puede importar. */
  books: ImportTarget[];
  /** Nombre del libro oficial del que sale el contenido, si es de uno. */
  officialSource: string | null;
  units: PreviewUnit[];
  problems: ImportProblem[];
  ignored: { label: string; count: number }[];
  /** Entradas de otros libros que nombra el archivo y Roll2Go no tiene. */
  missing: number;
};

/** La colección de 5etools. `mine` y `here`: los `path` que el usuario ya ha importado y los que Roll2Go trae por defecto. */
export type ImportCollection = { items: CollectionItem[]; communityDown: boolean; mine: string[]; here: string[] };

export const ALREADY_HERE = "Ya está en Roll2Go.";
