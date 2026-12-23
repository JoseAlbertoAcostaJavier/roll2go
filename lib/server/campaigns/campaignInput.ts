import "server-only";
import { system as rpgSystems } from "@/lib/utils/systems";
import type { BookOption } from "@/lib/rules/catalog/types";
import { detectImageType } from "@/lib/server/account/images";
import { CampaignImage } from "@/lib/models/CampaignImage";

export const MAX_IMAGE = 2 * 1024 * 1024; // 2 MB
const MAX_LOGO = 1 * 1024 * 1024; // 1 MB

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const flag = (v: FormDataEntryValue | null) => v === "true";

// Lista de ids en JSON. Mal formada, se trata como vacía
function idList(v: FormDataEntryValue | null): string[] {
  try {
    const parsed: unknown = JSON.parse(text(v) || "[]");
    return Array.isArray(parsed) ? parsed.filter((b): b is string => typeof b === "string") : [];
  } catch {
    return [];
  }
}

export type NewImage = { data: Buffer; contentType: string };

// Lee y valida un archivo de imagen. Si no se ha enviado archivo, no hay imagen ni error.
export async function readImage(
  entry: FormDataEntryValue | null,
  maxBytes: number,
): Promise<{ image?: NewImage; error?: string }> {
  if (!(entry instanceof File) || entry.size === 0) return {};
  if (entry.size > maxBytes)
    return {
      error: `La imagen no puede pesar más de ${maxBytes / 1024 / 1024} MB.`,
    };
  const data = Buffer.from(await entry.arrayBuffer());
  const contentType = detectImageType(data);
  if (!contentType) return { error: "Usa una imagen PNG, JPG o WebP." };
  return { image: { data, contentType } };
}

// Guarda una imagen en MongoDB y devuelve su id
export async function storeImage(img: NewImage, owner: string) {
  const doc = await CampaignImage.create({ ...img, owner });
  return doc._id;
}

/* Valida los datos del formulario de campaña (el servidor repite todas las comprobaciones del navegador).
   visibleBooks: libros que el usuario puede aprobar (los que ve). ownBooks: los suyos, que puede compartir con la mesa.
   lockedSystemId: al editar, el sistema no cambia. */
export async function parseCampaignForm(
  form: FormData,
  opts: { visibleBooks: BookOption[]; ownBooks: BookOption[]; lockedSystemId?: string },
) {
  const name = text(form.get("name")).trim();
  const systemId = opts.lockedSystemId ?? text(form.get("systemId"));
  const statusRaw = text(form.get("status"));
  const shortDescription = text(form.get("shortDescription")).trim();
  const description = text(form.get("description"));
  const privateNotes = text(form.get("privateNotes"));
  const restrictBooks = flag(form.get("restrictBooks"));
  const allowCharacters = flag(form.get("allowCharacters"));
  const allowInternal = flag(form.get("allowInternal"));
  const allowExternal = flag(form.get("allowExternal"));
  // Sesión 0: tono y herramientas de seguridad
  const safety = {
    tone: text(form.get("safetyTone")).trim(),
    lines: text(form.get("safetyLines")).trim(),
    veils: text(form.get("safetyVeils")).trim(),
  };

  let allowedBooks = idList(form.get("allowedBooks"));
  const sharedBooks = [...new Set(idList(form.get("sharedBooks")))];

  const errors: Record<string, string> = {};
  if (name.length < 3 || name.length > 80)
    errors.name = "El nombre debe tener entre 3 y 80 caracteres.";
  if (!rpgSystems.some((s) => s.id === systemId))
    errors.systemId = "Elige un sistema de rol.";
  if (statusRaw !== "active" && statusRaw !== "inactive")
    errors.status = "Estado no válido.";
  if (shortDescription.length > 300)
    errors.shortDescription = "Máximo 300 caracteres.";
  if (description.length > 100000)
    errors.description = "La descripción es demasiado larga.";
  if (privateNotes.length > 20000)
    errors.privateNotes = "Las notas son demasiado largas.";
  if (safety.tone.length > 300) errors.safetyTone = "Máximo 300 caracteres.";
  if (safety.lines.length > 1000) errors.safetyLines = "Máximo 1000 caracteres.";
  if (safety.veils.length > 1000) errors.safetyVeils = "Máximo 1000 caracteres.";
  if (allowCharacters && !allowInternal && !allowExternal) {
    errors.characters =
      "Elige si se admiten personajes internos, externos o ambos.";
  }

  if (restrictBooks && !errors.systemId) {
    const visible = new Set(opts.visibleBooks.filter((b) => b.systemId === systemId).map((b) => b.id));
    allowedBooks = [...new Set(allowedBooks)];
    // (sin ninguno marcado, quedan las reglas básicas, que siempre están incluidas)
    if (allowedBooks.some((id) => !visible.has(id))) {
      errors.books =
        "Hay libros que no son de ese sistema o que no puedes usar.";
    }
  } else {
    allowedBooks = [];
  }

  const own = new Set(opts.ownBooks.filter((b) => b.systemId === systemId).map((b) => b.id));
  if (!errors.systemId && sharedBooks.some((id) => !own.has(id))) errors.sharedBooks = "Solo puedes compartir tus propios libros de ese sistema.";

  const image = await readImage(form.get("image"), MAX_IMAGE);
  const logo = await readImage(form.get("logo"), MAX_LOGO);
  if (image.error) errors.image = image.error;
  if (logo.error) errors.logo = logo.error;

  return {
    errors,
    value: {
      name,
      systemId,
      status: statusRaw as "active" | "inactive",
      shortDescription,
      description,
      privateNotes,
      restrictBooks,
      allowedBooks,
      sharedBooks,
      characters: allowCharacters
        ? { allowed: true, internal: allowInternal, external: allowExternal }
        : { allowed: false, internal: false, external: false },
      safety,
    },
    image: image.image,
    logo: logo.image,
    removeImage: flag(form.get("removeImage")),
    removeLogo: flag(form.get("removeLogo")),
  };
}
