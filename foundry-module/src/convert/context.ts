// Lo que necesitan las conversiones del resto del personaje. Los ids de todos los objetos se reparten antes de convertir.
import type { Rec } from "../types";

export const MODULE_ID = "roll2go-importer";

export type Ctx = {
  /** Id nuevo de FoundryVTT: 16 letras o cifras. */
  makeId: () => string;
  useSpanish: boolean;
  compendiumIcons: boolean;
  /** Escalas que tienen las clases importadas, «clase.escala». */
  scales: ReadonlySet<string>;
  /** Id del objeto de cada `instanceId`. */
  itemIds: ReadonlyMap<string, string>;
  /** Id del objeto de cada clave del catálogo, en minúsculas, para los costes que citan otro rasgo. */
  keyIds: ReadonlyMap<string, string>;
  /** Id del rasgo que guarda cada recurso («focus point»…). */
  resources: ReadonlyMap<string, string>;
  /** «class:wizard» de cada clase o subclase lanzadora, por su `instanceId`. */
  sources: ReadonlyMap<string, string>;
  /** Libros de los que sale el personaje, por su id. */
  books: ReadonlyMap<string, { key: string; name: string; rules: "2014" | "2024"; own: boolean }>;
};

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const escapeHtml = (s: string): string => s.replace(/[&<>"']/g, (c) => ESCAPES[c]);
/** Texto del jugador a HTML: escapado y con sus párrafos y saltos. */
export const plainToHtml = (s: string): string => s.trim().split(/\n{2,}/).filter((p) => p.trim())
  .map((p) => `<p>${escapeHtml(p.trim()).replaceAll("\n", "<br>")}</p>`).join("");

export const isRec = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);
export const asList = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
export const slug = (name: string): string => name.toLowerCase().replace(/[’']/g, "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Marca de lo importado, para reconocerlo al actualizar. `source5e`: qué es en 5etools, para automatizarlo y animarlo; lo de
 * libros propios no la lleva, aunque se llame igual que algo oficial.
 */
export function importFlags(instanceId: string, source: { key: string; bookId: string; name: string; kind: string } | null, ctx: Ctx): Rec {
  const book = source && ctx.books.get(source.bookId);
  return { [MODULE_ID]: {
    instanceId, ...(source ? { key: source.key, bookId: source.bookId } : {}),
    ...(book && !book.own ? { source5e: { name: source.name, source: book.key, kind: source.kind } } : {}),
  } };
}
