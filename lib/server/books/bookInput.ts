import "server-only";
import { MAX_BOOK_DESCRIPTION, MAX_BOOK_NAME } from "@/lib/server/books/bookAccess";
import { MAX_IMAGE, readImage, type NewImage } from "@/lib/server/campaigns/campaignInput";
import type { BookEdition } from "@/lib/rules/catalog/types";
import { hasBookEdition, isBookAccess, type BookAccess } from "@/lib/shared/bookAccess";
import { system as rpgSystems } from "@/lib/utils/systems";
import { cleanText } from "@/lib/utils/utils";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

export type BookFormValue = { name: string; systemId: string; description: string; visibility: BookAccess; edition?: BookEdition };

/* Valida el formulario de un libro propio (el servidor repite las comprobaciones del navegador).
   systemId: al editar, el del libro, que no cambia. imported: tiene contenido importado. hasEntries: no está vacío. */
export async function parseBookForm(
  form: FormData,
  opts: { systemId?: string; imported: boolean; hasEntries: boolean; current?: { edition?: string } },
): Promise<{ errors: Record<string, string>; value: BookFormValue; image?: NewImage; removeImage: boolean }> {
  const errors: Record<string, string> = {};
  const name = cleanText(text(form.get("name"))).replace(/\s+/g, " ").trim();
  const description = cleanText(text(form.get("description")));
  const systemId = opts.systemId ?? text(form.get("systemId"));
  const access = text(form.get("visibility"));
  const edition = text(form.get("edition"));

  if (!name || name.length > MAX_BOOK_NAME) errors.name = `Escribe un nombre de ${MAX_BOOK_NAME} caracteres como máximo.`;
  if (description.length > MAX_BOOK_DESCRIPTION) errors.description = `La descripción no puede pasar de ${MAX_BOOK_DESCRIPTION} caracteres.`;
  if (!rpgSystems.some((s) => s.id === systemId)) errors.systemId = "Elige un sistema de rol.";
  if (!isBookAccess(access)) errors.visibility = "Elige quién puede ver el libro.";
  else if (opts.imported && access !== "private") errors.visibility = "Un libro con contenido importado tiene que ser privado.";

  const usesEdition = hasBookEdition(systemId);
  if (usesEdition) {
    if (edition !== "2024" && edition !== "2014") errors.edition = "Elige para qué reglas es el libro.";
    else if (opts.hasEntries && opts.current?.edition && opts.current.edition !== edition)
      errors.edition = "No se puede cambiar la edición de un libro con contenido.";
  }

  const image = await readImage(form.get("image"), MAX_IMAGE);
  if (image.error) errors.image = image.error;

  return {
    errors,
    value: { name, systemId, description, visibility: access as BookAccess, ...(usesEdition ? { edition: edition as BookEdition } : {}) },
    image: image.image,
    removeImage: form.get("removeImage") === "true",
  };
}
