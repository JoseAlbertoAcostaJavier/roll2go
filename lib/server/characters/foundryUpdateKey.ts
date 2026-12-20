import "server-only";
// Clave para actualizar un personaje desde FoundryVTT, sin sesión. Distinta del enlace, que solo deja leer: el enlace se
// comparte con el director y con él nadie debe poder cambiar la ficha. Se muestra una vez y se guarda solo su huella.
import crypto from "node:crypto";
import { Character } from "@/lib/models/Character";
import { connectDB } from "@/lib/models/mongodb";
import { isValidId } from "@/lib/server/ids";
import { fail, type Result } from "@/lib/server/result";

const NOT_FOUND = "Personaje no encontrado.";

/** 32 bytes al azar (256 bits) en 43 caracteres. */
export const UPDATE_KEY_REGEX = /^[A-Za-z0-9_-]{43}$/;

const hashOf = (key: string) => crypto.createHash("sha256").update(key).digest("hex");

/** Si el personaje tiene clave de actualización. Nunca la devuelve: no se guarda. Solo el dueño. */
export async function hasUpdateKey(userId: string, id: string): Promise<Result<{ enabled: boolean }>> {
  if (!isValidId(id)) return fail(404, NOT_FOUND);
  await connectDB();
  const character = await Character.findOne({ _id: id, owner: userId }).select("+updateKeyHash").lean();
  return character ? { ok: true, enabled: !!character.updateKeyHash } : fail(404, NOT_FOUND);
}

/** Crea la clave (la anterior deja de valer) y la devuelve esta única vez. Solo el dueño. */
export async function createUpdateKey(userId: string, id: string): Promise<Result<{ key: string }>> {
  if (!isValidId(id)) return fail(404, NOT_FOUND);
  await connectDB();
  const key = crypto.randomBytes(32).toString("base64url");
  // Sin tocar `updatedAt`: la ficha no ha cambiado
  const res = await Character.updateOne({ _id: id, owner: userId }, { $set: { updateKeyHash: hashOf(key) } }, { timestamps: false });
  return res.matchedCount ? { ok: true, key } : fail(404, NOT_FOUND);
}

/** Anula la clave. Solo el dueño. */
export async function clearUpdateKey(userId: string, id: string): Promise<Result> {
  if (!isValidId(id)) return fail(404, NOT_FOUND);
  await connectDB();
  const res = await Character.updateOne({ _id: id, owner: userId }, { $unset: { updateKeyHash: "" } }, { timestamps: false });
  return res.matchedCount ? { ok: true } : fail(404, NOT_FOUND);
}

/**
 * El personaje de esa clave, o null. Los datos vienen de una petición sin sesión: si no son texto con la forma correcta no
 * llegan a la consulta. Se busca por la huella, así que la comparación la hace la base de datos sobre un valor que no
 * revela nada de la clave.
 */
export async function findByUpdateKey(id: unknown, key: unknown) {
  if (typeof id !== "string" || !isValidId(id) || typeof key !== "string" || !UPDATE_KEY_REGEX.test(key)) return null;
  await connectDB();
  return Character.findOne({ _id: id, updateKeyHash: hashOf(key) }).select("owner updatedAt").lean();
}
