import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { Book } from "@/lib/models/Book";
import { CORE_BOOK_KEY } from "@/lib/rules/catalog/pickBooks";
import type { BookOption } from "@/lib/rules/catalog/types";
import { blockedIdsOf } from "@/lib/server/social/blocks";
import { friendIdsOf } from "@/lib/server/social/friends";

export type { BookOption };

/* Ids antiguos del catálogo fijo de lib/books.ts -> sigla del Book oficial.
   Solo lo usa scripts/migrate-book-ids.ts. */
export const LEGACY_BOOK_KEYS: Record<string, string> = {
  "dnd-2024-phb": "XPHB",
  "dnd-2024-dmg": "XDMG",
  "dnd-2024-mm": "XMM",
  "dnd-5-phb": "PHB",
  "dnd-5-dmg": "DMG",
  "dnd-5-mm": "MM",
};

type BookDoc = {
  _id: unknown;
  key?: string;
  systemId: string;
  name: string;
  license?: { type?: BookOption["license"]; attribution?: string };
  edition?: BookOption["edition"];
};

const toOption = (b: BookDoc): BookOption => ({
  id: String(b._id),
  key: b.key ?? "",
  systemId: b.systemId,
  name: b.name,
  license: b.license?.type ?? "own",
  attribution: b.license?.attribution ?? "",
  ...(b.edition ? { edition: b.edition } : {}),
});

// Solo los libros que se ofrecen como libros de reglas (no los de apoyo, como el de las tablas de nombres)
export const LISTED = { listed: { $ne: false } } as const;

const NOT_ARCHIVED = { archived: { $ne: true } } as const;

/** Filtro de los libros que un usuario puede usar en sus personajes: oficiales públicos y listados, y los suyos sin
 *  archivar (opcionalmente de un sistema). Sin usuario (un visitante del catálogo), solo los oficiales. */
export function visibleBooksFilter(userId: string | null, systemId?: string): Record<string, unknown> {
  return {
    $or: [{ owner: null, visibility: "public", ...LISTED }, ...(userId ? [{ owner: userId, ...NOT_ARCHIVED }] : [])],
    ...(systemId ? { systemId } : {}),
  };
}

// Libros oficiales (owner null), públicos y listados de un sistema, por nombre
export async function officialBooksOf(systemId: string): Promise<BookOption[]> {
  await connectDB();
  const docs = await Book.find({ owner: null, visibility: "public", systemId, ...LISTED })
    .sort({ name: 1 })
    .lean();
  return docs.map(toOption);
}

/** Libros de un sistema que salen en su lista, que son más de los que se pueden usar: los oficiales, los públicos de
 *  cualquiera, todos los propios (también los archivados) y los que sus amigos comparten con sus amigos. */
export async function listedBookIds(userId: string | null, systemId: string): Promise<string[]> {
  await connectDB();
  const [friends, blocked] = userId ? await Promise.all([friendIdsOf(userId), blockedIdsOf(userId)]) : [[], []];
  const off = new Set(blocked);
  const docs = await Book.find({
    systemId,
    $or: [
      { owner: null, visibility: "public", ...LISTED },
      { owner: { $ne: null }, visibility: "public", ...NOT_ARCHIVED },
      ...(userId ? [{ owner: userId }, { owner: { $in: friends.filter((f) => !off.has(f)) }, visibility: "friends", ...NOT_ARCHIVED }] : []),
    ],
  }).select("_id").sort({ name: 1 }).lean();
  return docs.map((d: { _id: unknown }) => String(d._id));
}

// Libros que el usuario puede usar: oficiales públicos + los suyos (opcionalmente de un sistema)
export async function visibleBooksOf(userId: string | null, systemId?: string): Promise<BookOption[]> {
  await connectDB();
  const docs = await Book.find(visibleBooksFilter(userId, systemId)).sort({ name: 1 }).lean();
  return docs.map(toOption);
}

/** Ids de los libros de reglas básicas (siempre disponibles). */
export async function coreBookIds(): Promise<string[]> {
  await connectDB();
  const docs = await Book.find({ owner: null, key: CORE_BOOK_KEY }).select("_id").lean();
  return docs.map((b: { _id: unknown }) => String(b._id));
}

// Ids (de los dados) que son de libros oficiales y públicos, de cualquier sistema
export async function officialBookIds(ids: string[]): Promise<string[]> {
  const valid = ids.filter((id) => mongoose.isValidObjectId(id));
  if (valid.length === 0) return [];
  await connectDB();
  const docs = await Book.find({ _id: { $in: valid }, owner: null, visibility: "public" })
    .select("_id")
    .lean();
  return docs.map((d) => String(d._id));
}

/** Ids (de los dados) que son de libros creados por usuarios, también los archivados. */
export async function ownBookIds(ids: string[]): Promise<string[]> {
  const valid = ids.filter((id) => mongoose.isValidObjectId(id));
  if (valid.length === 0) return [];
  await connectDB();
  const docs = await Book.find({ _id: { $in: valid }, owner: { $ne: null } }).select("_id").lean();
  return docs.map((d: { _id: unknown }) => String(d._id));
}

// Libros por id; los ids que no son válidos o no existen se ignoran
export async function booksByIds(ids: string[]): Promise<BookOption[]> {
  const valid = ids.filter((id) => mongoose.isValidObjectId(id));
  if (valid.length === 0) return [];
  await connectDB();
  const docs = await Book.find({ _id: { $in: valid } }).lean();
  return docs.map(toOption);
}

/** Libros que el director comparte con la mesa. Solo valen los suyos, del sistema de la campaña y sin archivar. */
export async function sharedBooksOf(campaign: { owner: unknown; systemId: string; sharedBooks?: unknown[] | null }): Promise<BookOption[]> {
  const ids = (campaign.sharedBooks ?? []).map(String).filter((id) => mongoose.isValidObjectId(id));
  if (ids.length === 0) return [];
  await connectDB();
  const docs = await Book.find({ _id: { $in: ids }, owner: campaign.owner, systemId: campaign.systemId, ...NOT_ARCHIVED }).sort({ name: 1 }).lean();
  return docs.map(toOption);
}

/** Sigla en minúsculas de cada libro (vacía en los de usuario), para las direcciones de la sección Sistemas (`slugs.ts`). */
export async function bookKeysOf(ids: string[]): Promise<Map<string, string>> {
  const books = await booksByIds([...new Set(ids)]);
  return new Map(books.map((b) => [b.id, b.key.toLowerCase()]));
}
