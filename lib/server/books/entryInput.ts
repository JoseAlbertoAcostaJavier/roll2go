import "server-only";
import { MAX_BOOK_NAME, MAX_ENTRY_DESCRIPTION } from "@/lib/server/books/bookAccess";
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

/** Errores de lo que tienen todos los tipos. */
export function entryTextErrors({ name, description, lore }: EntryInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!name || name.length > MAX_BOOK_NAME) errors.name = `Escribe un nombre de ${MAX_BOOK_NAME} caracteres como máximo.`;
  const tooLong = `No puede pasar de ${MAX_ENTRY_DESCRIPTION.toLocaleString("es-ES")} caracteres.`;
  if (description.length > MAX_ENTRY_DESCRIPTION) errors.description = tooLong;
  if (lore.length > MAX_ENTRY_DESCRIPTION) errors.lore = tooLong;
  return errors;
}
