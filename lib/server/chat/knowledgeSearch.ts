import "server-only";
import mongoose from "mongoose";
import { Binary } from "mongodb";
import { connectDB } from "@/lib/models/mongodb";
import { embed, embedConfigFromEnv } from "@/lib/server/chat/embeddings";
import { KNOWLEDGE_COLLECTION, KNOWLEDGE_INDEX, type KnowledgeDoc } from "@/lib/rules/knowledge/store";
import type { Ref } from "@/lib/rules/types";
import type { FragmentKind } from "@/lib/rules/catalog/catalogContextText";

/** Fragmento encontrado: de una entrada del catálogo o de una guía propia (`kind: "guide"`, `ref.key: "guide:ruta"`). */
export type KnowledgeHit = { ref: Ref; kind: FragmentKind; text: string; score: number };

// Huella de la pregunta: si el servidor de embeddings tarda más, se responde sin búsqueda semántica
const EMBED_TIMEOUT_MS = 5000;
// Candidatos que Atlas compara antes de quedarse con los mejores (más = más preciso y más lento)
const NUM_CANDIDATES = 120;
/* Parecido mínimo (Atlas da (1 + coseno) / 2, entre 0 y 1): por debajo, el fragmento casi nunca tiene que ver con la
   pregunta y solo añadiría ruido al prompt. */
export const MIN_SCORE = 0.72;

/** Fragmentos del catálogo más parecidos en significado a la pregunta, solo de los libros dados. Vacío si falla algo. */
export async function searchKnowledge(question: string, books: string[], limit = 5): Promise<KnowledgeHit[]> {
  const cfg = embedConfigFromEnv(process.env);
  const ids = books.filter((b) => mongoose.isValidObjectId(b)).map((b) => new mongoose.Types.ObjectId(b));
  if (!cfg || !ids.length || !question.trim()) return [];
  try {
    const [vector] = await embed([question], cfg, AbortSignal.timeout(EMBED_TIMEOUT_MS));
    await connectDB();
    const docs = await mongoose.connection.db!.collection<KnowledgeDoc>(KNOWLEDGE_COLLECTION).aggregate<{
      book: unknown; entryKey: string; kind: FragmentKind; text: string; score: number;
    }>([
      {
        $vectorSearch: {
          index: KNOWLEDGE_INDEX,
          path: "embedding",
          queryVector: Binary.fromFloat32Array(vector),
          numCandidates: NUM_CANDIDATES,
          limit,
          filter: { book: { $in: ids } },
        },
      },
      { $project: { _id: 0, book: 1, entryKey: 1, kind: 1, text: 1, score: { $meta: "vectorSearchScore" } } },
    ]).toArray();
    return docs
      .filter((d) => d.score >= MIN_SCORE)
      .map((d) => ({ ref: { book: String(d.book), key: d.entryKey }, kind: d.kind, text: d.text, score: d.score }));
  } catch (err) {
    console.warn("Asistente sin búsqueda semántica:", (err as Error).message);
    return [];
  }
}
