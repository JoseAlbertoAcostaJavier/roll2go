import "server-only";
import { MAX_BOOK_NAME, MAX_ENTRY_DESCRIPTION } from "@/lib/server/books/bookAccess";
import { MAX_IMAGE, readImage, type NewImage } from "@/lib/server/campaigns/campaignInput";
import { cleanText } from "@/lib/utils/utils";

export type EntryInput = {
  kind: string; name: string; description: string; lore: string;
  /** Campos del formulario sin comprobar: los convierte y valida el módulo de cada tipo. */
  fields: unknown;
  /** Cuándo se guardó por última vez lo que se está editando (ms). */
  version: number;
};

const text = (v: unknown) => (typeof v === "string" ? cleanText(v) : "");

/** Lee lo que envía el formulario de un elemento. `null` si no tiene su forma. */
export function readEntryInput(form: FormData): EntryInput | null {
  let entry: unknown;
  try {
    entry = JSON.parse(String(form.get("entry") ?? ""));
  } catch {
    return null;
  }
  if (typeof entry !== "object" || entry === null || Array.isArray(entry)) return null;
  const e = entry as Record<string, unknown>;
  return {
    kind: text(e.kind), name: text(e.name).replace(/\s+/g, " ").trim(), description: text(e.description), lore: text(e.lore),
    fields: e.fields, version: Number(e.version),
  };
}

/** Errores de lo que tienen todos los tipos. Lo que sigue como estaba guardado (`saved`) no da error. */
export function entryTextErrors({ name, description, lore }: EntryInput, saved?: { name: string; description: string; lore: string }): Record<string, string> {
  const errors: Record<string, string> = {};
  if (name !== saved?.name && (!name || name.length > MAX_BOOK_NAME)) errors.name = `Escribe un nombre de ${MAX_BOOK_NAME} caracteres como máximo.`;
  const tooLong = `No puede pasar de ${MAX_ENTRY_DESCRIPTION.toLocaleString("es-ES")} caracteres.`;
  if (description !== saved?.description && description.length > MAX_ENTRY_DESCRIPTION) errors.description = tooLong;
  if (lore !== saved?.lore && lore.length > MAX_ENTRY_DESCRIPTION) errors.lore = tooLong;
  return errors;
}

export const IMAGE_FIELDS = { portrait: "portraitId", image: "imageId" } as const;
export type ImageField = keyof typeof IMAGE_FIELDS;
export type EntryImages = { files: Partial<Record<ImageField, NewImage>>; remove: ImageField[]; errors: Record<string, string> };

/** Imágenes que llegan con el formulario. Solo las llevan las criaturas; en los demás tipos se ignoran. */
export async function readEntryImages(form: FormData, kind: string): Promise<EntryImages> {
  const out: EntryImages = { files: {}, remove: [], errors: {} };
  if (kind !== "monster") return out;
  for (const field of Object.keys(IMAGE_FIELDS) as ImageField[]) {
    const { image, error } = await readImage(form.get(field), MAX_IMAGE);
    if (error) out.errors[field] = error;
    if (image) out.files[field] = image;
    else if (form.get(field === "portrait" ? "removePortrait" : "removeImage") === "true") out.remove.push(field);
  }
  return out;
}
