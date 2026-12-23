import "server-only";
// «Actualizar Roll2Go» desde FoundryVTT: escribe en la ficha lo que cambió en la mesa, con la clave de actualización y sin
// sesión. Solo lo que permite `applyPush` (PG, usos, espacios, estados, monedas, PX, preparados y equipo), todo junto o nada,
// y solo si la ficha sigue como la leyó el módulo.
import crypto from "node:crypto";
import { Character } from "@/lib/models/Character";
import { connectDB } from "@/lib/models/mongodb";
import { applyPush, MAX_PUSH_CHANGES, pushContext } from "@/lib/rules/dnd2024/export/push";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import { getEntriesIn, listNameIndex, resolveRef } from "@/lib/server/catalog/catalog";
import { findByUpdateKey } from "@/lib/server/characters/foundryUpdateKey";
import { loadForWrite } from "@/lib/server/characters/writeAccess";
import { rateLimit } from "@/lib/server/rateLimit";
import { fail, type Result } from "@/lib/server/result";
import type { FoundryPushResult } from "@/lib/shared/foundryExport";

// El mismo mensaje si el personaje no existe, si la clave no es la suya o si se anuló
const BAD_KEY = "Clave no válida o anulada.";
const MAX_PUSHES = 120;
const WINDOW_SECONDS = 60 * 60;
const CHANGED = "La ficha de Roll2Go ha cambiado desde que se leyó.";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isRef = (v: unknown): v is Ref => isObj(v) && typeof v.book === "string" && typeof v.key === "string";
const normal = (s: string) => s.trim().toLocaleLowerCase("es");

/** Id de línea de un objeto de FoundryVTT, con la forma de los demás: el mismo personaje y objeto dan siempre el mismo. */
const lineIdOf = (characterId: string, temp: string) =>
  crypto.createHash("sha256").update(`${characterId}:${temp}`).digest("hex").slice(0, 24);

/**
 * Objetos añadidos en FoundryVTT: si el nombre coincide con uno solo de los objetos de sus libros, se usa ese; si no hay o
 * hay varios, se queda personalizado. Nunca se adivina.
 */
async function withCatalogRefs(changes: unknown[], books: string[]): Promise<unknown[]> {
  const loose = changes.filter((c) => isObj(c) && c.kind === "itemAdd" && c.ref == null && typeof c.name === "string");
  if (!loose.length) return changes;
  const items = (await listNameIndex(books)).filter((r) => r.kind === "item");
  return changes.map((c) => {
    if (!loose.includes(c)) return c;
    const name = normal(String((c as Obj).name));
    const found = items.filter((r) => normal(r.name) === name || (r.nameEs && normal(r.nameEs) === name));
    return found.length === 1 ? { ...(c as Obj), ref: found[0].ref } : c;
  });
}

export async function pushByKey(body: unknown): Promise<Result<FoundryPushResult>> {
  if (!isObj(body)) return fail(404, BAD_KEY);
  const character = await findByUpdateKey(body.characterId, body.key);
  if (!character) return fail(404, BAD_KEY);
  const base = new Date(character.updatedAt);
  if (typeof body.base !== "string" || body.base !== base.toISOString()) return fail(412, CHANGED);
  if (!Array.isArray(body.changes) || body.changes.length > MAX_PUSH_CHANGES) return fail(400, "Petición no válida.");

  const id = String(character._id);
  // Con la clave ya aceptada (los intentos fallidos no bloquean a nadie) y antes de escribir: rechazar algo ya guardado haría
  // repetir el envío
  const limited = await rateLimit("foundry_push", id, MAX_PUSHES, WINDOW_SECONDS);
  if (!limited.ok) return fail(429, "Demasiados envíos seguidos. Espera unos minutos.");
  const { found, failure } = await loadForWrite(String(character.owner), id);
  if (failure) return failure;
  const changes = await withCatalogRefs(body.changes, found.books);

  // Entradas que pueden citar los cambios, solo de los libros del personaje: conjuros que se preparan y objetos que se añaden
  const entries = new Map<string, CatalogEntry>(found.entries);
  const wanted = changes.flatMap((c) => (isObj(c) ? [c.spell, c.ref] : [])).filter(isRef).filter((r) => found.books.includes(r.book));
  for (const e of await getEntriesIn(wanted, found.books)) entries.set(refKey(e.ref), e);
  const items = new Map([...entries].filter(([, e]) => e.ref.key.startsWith("item:")));
  for (const r of wanted.filter((w) => w.key.startsWith("item:") && !items.has(refKey(w)))) {
    const e = await resolveRef(r, found.books);
    if (e) items.set(refKey(r), e);
  }

  const result = applyPush(found.sheet, changes, pushContext(found.sheet, entries, (r) => items.get(refKey(r)) ?? null, (temp) => lineIdOf(id, temp)));
  if (!result.ok) return fail(400, result.error);

  await connectDB();
  // Solo si nadie la ha cambiado desde que la leyó el módulo: así no se pisa ningún cambio hecho en la web
  const saved = await Character.findOneAndUpdate(
    { _id: id, "sheet.version": 2, updatedAt: base },
    { $set: { sheet: result.sheet } },
    { new: true, projection: { updatedAt: 1 } },
  ).lean();
  if (!saved) return fail(412, CHANGED);
  return { ok: true, updatedAt: new Date(saved.updatedAt).toISOString(), added: result.added };
}
