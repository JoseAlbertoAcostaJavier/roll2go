import "server-only";
// Exportación de un personaje a FoundryVTT: carga lo que hace falta, construye el contenido y gestiona la clave del enlace
// con que se importa sin sesión.
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { Character } from "@/lib/models/Character";
import { connectDB } from "@/lib/models/mongodb";
import { derive } from "@/lib/rules/dnd2024/derive";
import { buildFoundryExport } from "@/lib/rules/dnd2024/export";
import { spellRefs } from "@/lib/rules/dnd2024/export/spells";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { detectImageType, loadImage } from "@/lib/server/account/images";
import { booksByIds } from "@/lib/server/catalog/books";
import { getEntries } from "@/lib/server/catalog/catalog";
import { loadCharacterFor, OUTDATED_SHEET_ERROR } from "@/lib/server/characters/characterAccess";
import { loadForWrite } from "@/lib/server/characters/writeAccess";
import { isValidId } from "@/lib/server/ids";
import { fail, type Result } from "@/lib/server/result";
import { characterPortraitUrl, defaultPortraitSrc, isPortraitPath } from "@/lib/shared/defaultPortraits";
import type { FoundryExport } from "@/lib/shared/foundryExport";

const NOT_FOUND = "Personaje no encontrado.";
// El mismo mensaje si el personaje no existe, si la clave no es la suya o si se anuló
const BAD_LINK = "Enlace no válido o anulado.";
const NO_PORTRAIT = "Este personaje no tiene retrato.";
const OUTDATED_FOR_OTHERS =
  "Esta ficha es de una versión anterior. Su dueño tiene que abrir «Exportar a FoundryVTT» una vez para actualizarla.";

/**
 * Contenido de un personaje para FoundryVTT, para quien puede ver su ficha. `origin`: dirección de Roll2Go. Al dueño se le
 * carga como para escribir: así una hoja antigua se convierte y se guarda, y los ids de sus objetos quedan fijos. Leída
 * por otro, recibiría ids nuevos en cada exportación y al reimportar se duplicaría todo: por eso se rechaza.
 */
export async function exportCharacter(userId: string, id: string, origin: string): Promise<Result<{ data: FoundryExport }>> {
  const own = await loadCharacterFor(userId, id, "write");
  const found = own ?? (await loadCharacterFor(userId, id, "read"));
  if (!found) return fail(404, NOT_FOUND);
  if (found.outdated) return fail(409, own ? OUTDATED_SHEET_ERROR : OUTDATED_FOR_OTHERS);

  const { character, sheet } = found;
  // Los conjuros no vienen con las entradas de la hoja. Solo de los libros que el personaje puede usar, como en la ficha: el
  // resto sale con su nombre y sin texto
  const refs = spellRefs(derive(sheet, found.entries)).filter((r) => found.books.includes(r.book));
  const spells = await getEntries(refs);
  const entries = new Map([...found.entries, ...spells.map((e) => [refKey(e.ref), e] as const)]);
  const books = await booksByIds([...new Set([...entries.values()].map((e) => e.ref.book))]);

  return {
    ok: true,
    data: buildFoundryExport({
      character: {
        id: String(character._id), name: character.name, pronouns: character.pronouns ?? [], backstory: character.backstory ?? "",
        updatedAt: new Date(character.updatedAt), hasPortrait: !!characterPortraitUrl(character), url: `${origin}/characters/${id}`,
      },
      sheet, entries,
      books: books.map((b) => ({ id: b.id, key: b.key, name: b.name, license: b.license, attribution: b.attribution, edition: b.edition })),
      now: new Date(),
    }),
  };
}

/** 16 bytes al azar (128 bits) en 22 caracteres. */
export const EXPORT_KEY_REGEX = /^[A-Za-z0-9_-]{22}$/;

/**
 * La clave del enlace, para su dueño; `null` si no lo ha creado. Se pide al abrir la ventana: de paso convierte y guarda una
 * ficha antigua, para que después la pueda exportar el director.
 */
export async function getExportKey(userId: string, id: string): Promise<Result<{ key: string | null }>> {
  if (!isValidId(id)) return fail(404, NOT_FOUND);
  const loaded = await loadForWrite(userId, id);
  // Una que no se puede convertir no se exporta, pero su enlace se puede anular
  if (loaded.failure?.status === 404) return loaded.failure;
  const character = await Character.findOne({ _id: id, owner: userId }).select("+exportKey").lean();
  if (!character) return fail(404, NOT_FOUND);
  return { ok: true, key: character.exportKey ?? null };
}

/** Crea o cambia la clave; la anterior deja de valer. Solo el dueño. */
export async function createExportKey(userId: string, id: string): Promise<Result<{ key: string }>> {
  const loaded = await loadForWrite(userId, id);
  if (loaded.failure) return loaded.failure;
  const key = crypto.randomBytes(16).toString("base64url");
  // Sin tocar `updatedAt`: la ficha no ha cambiado
  const res = await Character.updateOne({ _id: id, owner: userId }, { $set: { exportKey: key } }, { timestamps: false });
  return res.matchedCount ? { ok: true, key } : fail(404, NOT_FOUND);
}

/** Anula el enlace. Solo el dueño. */
export async function clearExportKey(userId: string, id: string): Promise<Result> {
  if (!isValidId(id)) return fail(404, NOT_FOUND);
  await connectDB();
  const res = await Character.updateOne({ _id: id, owner: userId }, { $unset: { exportKey: "" } }, { timestamps: false });
  return res.matchedCount ? { ok: true } : fail(404, NOT_FOUND);
}

// Personaje con esa clave. Los dos datos vienen de una petición sin sesión: si no son texto con la forma correcta no llegan
// a la consulta (un objeto como { $ne: null } encontraría cualquiera)
async function findByKey(id: unknown, key: unknown) {
  if (typeof id !== "string" || !isValidId(id) || typeof key !== "string" || !EXPORT_KEY_REGEX.test(key)) return null;
  await connectDB();
  return Character.findOne({ _id: id, exportKey: key }).select("owner portraitId presetPortrait").lean();
}

/** Contenido del personaje para quien tiene la clave de su enlace, sin sesión. */
export async function exportByKey(id: unknown, key: unknown, origin: string): Promise<Result<{ data: FoundryExport }>> {
  const character = await findByKey(id, key);
  return character ? exportCharacter(String(character.owner), String(character._id), origin) : fail(404, BAD_LINK);
}

/** Retrato del personaje, subido o del catálogo, para quien tiene la clave de su enlace. */
export async function portraitByKey(id: unknown, key: unknown): Promise<Result<{ body: Uint8Array; contentType: string }>> {
  const character = await findByKey(id, key);
  if (!character) return fail(404, BAD_LINK);
  if (character.portraitId) {
    const image = await loadImage(String(character.portraitId));
    return image ? { ok: true, body: new Uint8Array(image.data), contentType: image.contentType } : fail(404, NO_PORTRAIT);
  }
  if (!isPortraitPath(character.presetPortrait)) return fail(404, NO_PORTRAIT);
  const file = await readFile(path.join(process.cwd(), "public", defaultPortraitSrc(character.presetPortrait))).catch(() => null);
  const contentType = file && detectImageType(file);
  return file && contentType ? { ok: true, body: new Uint8Array(file), contentType } : fail(404, NO_PORTRAIT);
}
