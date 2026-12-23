import "server-only";
import { getEntries, listNameIndex, usableBooks } from "@/lib/server/catalog/catalog";
import mongoose from "mongoose";
import { coreBookIds, visibleBooksOf } from "@/lib/server/catalog/books";
import { Campaign } from "@/lib/models/Campaign";
import { Character } from "@/lib/models/Character";
import { activatedBookIds, booksForEdition2024 } from "@/lib/rules/catalog/editionBooks";
import { findMentions, type NameRow } from "@/lib/rules/catalog/mentions";
import { formatCatalogContext, fragmentFitsCharacter, pickFragments, rankFragments, type CharacterProfile } from "@/lib/rules/catalog/catalogContextText";
import { searchKnowledge } from "@/lib/server/chat/knowledgeSearch";
import type { ClassData } from "@/lib/rules/types";

/* Búsqueda en el catálogo para el Asistente de Rol (RAG), de los libros que el usuario puede usar en ese sistema o
   campaña, para que el modelo responda con las reglas reales en vez de recordarlas. Dos búsquedas a la vez:
   - por nombre: las entradas que la pregunta nombra («Bola de fuego», «Agarrado») van enteras;
   - por significado (Vector Search): los fragmentos más parecidos a la pregunta, aunque no nombre nada
     («¿cómo funcionan las salvaciones?»), sin repetir los de las entradas anteriores.
   Si algo falla, el asistente responde con lo que haya (o sin catálogo). */
type CatalogOpts = {
  question: string;
  systemId: string;
  userId: string | null;
  campaignId?: string;
  /** Personaje del asistente: quita los rasgos de otras clases y de niveles que aún no tiene. */
  character?: CharacterProfile;
};

/** Contexto del catálogo para el prompt (texto). */
export async function catalogContextFor(opts: CatalogOpts): Promise<string> {
  return (await catalogLookup(opts)).context;
}

/**
 * Contexto del catálogo y, además, los libros que se han usado (los que el usuario puede usar en ese sistema, edición
 * y campaña) y las entradas recuperadas por nombre: con ellos se validan las referencias de la respuesta (fase 4).
 */
export async function catalogLookup(opts: CatalogOpts): Promise<{ context: string; books: string[]; retrieved: NameRow[] }> {
  // Sin sistema (modo general sin elegir) no hay catálogo que consultar
  if (!opts.systemId) return { context: "", books: [], retrieved: [] };
  let books: string[] = [];
  try {
    books = await usableBooks({ userId: opts.userId, systemId: opts.systemId, campaignId: opts.campaignId });
    // En D&D 2024, sin los libros anteriores salvo que la campaña o un personaje del usuario los tenga activados
    if (opts.systemId === EDITION_2024_SYSTEM) {
      const [info, activated] = await Promise.all([
        visibleBooksOf(opts.userId, opts.systemId),
        activatedBooks(opts.userId, opts.systemId, opts.campaignId),
      ]);
      books = booksForEdition2024(books, info, activated);
    }
    if (!books.length) return { context: "", books, retrieved: [] };
    // Se piden más fragmentos de los que se usan para poder preferir los de los libros básicos
    const core = new Set(await coreBookIds());
    const [mentioned, found10] = await Promise.all([byName(opts.question, books, core), searchKnowledge(opts.question, books, 10)]);
    const hits = opts.character ? found10.filter((h) => fragmentFitsCharacter(h.text, opts.character!, opts.question)) : found10;

    const entries = mentioned.length ? await getEntries(mentioned.map((m) => m.ref)) : [];
    // getEntries no conserva el orden: se devuelve el de la búsqueda (primero el nombre más largo)
    const byKey = new Map(entries.map((e) => [`${e.ref.book}|${e.ref.key}`, e]));
    const found = mentioned.flatMap((m) => {
      const e = byKey.get(`${m.ref.book}|${m.ref.key}`);
      return e ? [{ entry: e, kind: m.kind }] : [];
    });
    // Clases nombradas: los nombres en español de sus rasgos, para la cabecera con sus datos (classHeader)
    const featureRefs = found
      .filter((f) => f.kind === "class")
      .flatMap((f) => ((f.entry.data as ClassData | null)?.features ?? []).map((x) => x.ref))
      .filter((r) => books.includes(r.book));
    const featureNames = new Map(
      (featureRefs.length ? await getEntries(featureRefs) : []).map((e) => [e.ref.key, e.nameEs || e.name]),
    );
    return {
      context: formatCatalogContext(found, pickFragments(rankFragments(hits, core, 5, opts.question), mentioned.map((m) => m.ref)), featureNames),
      books,
      retrieved: mentioned,
    };
  } catch (err) {
    console.warn("Asistente sin catálogo:", err);
    return { context: "", books, retrieved: [] };
  }
}

const EDITION_2024_SYSTEM = "dnd-2024";

/* Libros que el usuario ha activado expresamente: los que permite su campaña (si los restringe), los que comparte su director y los de sus
   personajes de esa campaña; sin campaña, los de todos sus personajes de ese sistema. Un visitante, ninguno. */
async function activatedBooks(userId: string | null, systemId: string, campaignId?: string): Promise<string[]> {
  if (!userId || !mongoose.isValidObjectId(userId)) return [];
  const owner = new mongoose.Types.ObjectId(userId);
  const [campaign, characters] = await Promise.all([
    campaignId && mongoose.isValidObjectId(campaignId)
      ? Campaign.findById(campaignId).select("restrictBooks allowedBooks sharedBooks").lean<{ restrictBooks?: boolean; allowedBooks?: string[]; sharedBooks?: string[] }>()
      : null,
    Character.find(campaignId && mongoose.isValidObjectId(campaignId) ? { owner, campaign: campaignId } : { owner, systemId })
      .select("books")
      .lean<{ books?: string[] }[]>(),
  ]);
  return activatedBookIds(campaign, characters);
}

// Entradas nombradas en la pregunta. Los libros básicos primero: si un nombre está en varios, se cita el de 2024
async function byName(question: string, books: string[], core: Set<string>): Promise<NameRow[]> {
  const rows = (await listNameIndex(books)).sort((a, b) => Number(core.has(b.ref.book)) - Number(core.has(a.ref.book)));
  return findMentions(question, rows);
}
