// Dónde y cómo se guardan los fragmentos del conocimiento del Asistente de Rol. Módulo puro: lo usan el script de
// indexado (scripts/index-knowledge.ts) y la búsqueda del servidor.

/** Colección de Atlas con un documento por fragmento: texto, huella (vector) y de qué entrada y libro sale. */
export const KNOWLEDGE_COLLECTION = "knowledgechunks";
/** Índice de Atlas Vector Search sobre `embedding`, con `book` como filtro (solo los libros del usuario). */
export const KNOWLEDGE_INDEX = "knowledge_vector";
/** Dimensiones de bge-m3. Si se cambia de modelo de embeddings hay que reindexar y recrear el índice. */
export const EMBED_DIMENSIONS = 1024;
export const DEFAULT_EMBED_MODEL = "bge-m3";

/** Definición del índice de Vector Search (similitud coseno; `book` y `kind` para filtrar). */
export const knowledgeIndexDefinition = {
  fields: [
    { type: "vector", path: "embedding", numDimensions: EMBED_DIMENSIONS, similarity: "cosine" },
    { type: "filter", path: "book" },
    { type: "filter", path: "kind" },
  ],
};

/** Documento guardado. `_id` es `libro|clave|n.º de fragmento`, estable entre ejecuciones del script. */
export type KnowledgeDoc = {
  _id: string;
  book: unknown; // ObjectId del libro
  entryKey: string;
  kind: string;
  index: number;
  text: string;
  /** Huella del texto y del modelo: si no cambia, no se vuelve a calcular el vector. */
  hash: string;
  model: string;
  embedding?: unknown; // vector binario float32 (BSON Binary subtipo 9)
};
