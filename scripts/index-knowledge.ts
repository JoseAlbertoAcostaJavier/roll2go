// Indexa el catálogo para la búsqueda semántica del Asistente de Rol (RAG): trocea las entradas de todos los libros,
// calcula la huella (embedding) de cada fragmento con el modelo de embeddings (bge-m3 en Ollama) y la guarda en Atlas
// como vector binario float32. Solo recalcula los fragmentos nuevos o cambiados y borra los que ya no existen.
// Uso: npm run index:knowledge                      (simulación: cuenta, estima y no escribe)
//      npm run index:knowledge -- --apply           (calcula las huellas y escribe en Atlas)
//      npm run index:knowledge -- --create-index    (crea el índice de Vector Search si no existe)
//      Opcional: --limit <n> (solo las n primeras entradas, para probar)
// Además del catálogo indexa las guías propias de knowledge/ (ver knowledge/README.md).
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";
import { Binary } from "mongodb";

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

import { connectDB } from "../lib/models/mongodb";
import { Book } from "../lib/models/Book";
import { BookEntry } from "../lib/models/BookEntry";
import { INDEXED_KINDS, bilingualName, entryChunks } from "../lib/rules/knowledge/chunks";
import { GUIDE_KIND, guideChunks, parseGuide } from "../lib/rules/knowledge/guides";
import { EMBED_DIMENSIONS, KNOWLEDGE_COLLECTION, KNOWLEDGE_INDEX, knowledgeIndexDefinition, type KnowledgeDoc } from "../lib/rules/knowledge/store";
import { embed, embedConfigFromEnv } from "../lib/server/chat/embeddings";
import type { EntryKind } from "../lib/rules/types";

const BATCH = 32;
// Lo que ocupa en Atlas cada fragmento además de su texto: el vector (4 bytes por dimensión) y los demás campos
const BYTES_PER_CHUNK = EMBED_DIMENSIONS * 4 + 200;

type EntryRow = {
  book: mongoose.Types.ObjectId;
  key: string;
  kind: EntryKind;
  name: string;
  nameEs?: string;
  description?: string;
  descriptionEs?: string;
  parent?: { book: mongoose.Types.ObjectId; key: string };
  data?: { level?: unknown };
};

// Archivos .md de una carpeta y sus subcarpetas, sin los README
function listMarkdown(dir: string): string[] {
  let names: import("node:fs").Dirent[];
  try {
    names = readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  return names.flatMap((d) => {
    const full = path.join(dir, d.name);
    if (d.isDirectory()) return listMarkdown(full);
    return d.isFile() && /\.md$/i.test(d.name) && !/^readme\.md$/i.test(d.name) ? [full] : [];
  });
}

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

async function main() {
  const apply = process.argv.includes("--apply");
  const createIndex = process.argv.includes("--create-index");
  const limitFlag = process.argv.indexOf("--limit");
  const limit = limitFlag >= 0 ? Number(process.argv[limitFlag + 1]) : 0;
  const cfg = embedConfigFromEnv(process.env);
  if (!cfg) throw new Error("Falta AI_BASE_URL (o AI_EMBED_BASE_URL) en .env.local: es el servidor de embeddings (Ollama).");

  await connectDB();
  const col = mongoose.connection.db!.collection<KnowledgeDoc>(KNOWLEDGE_COLLECTION);

  if (createIndex) {
    const existing = await col.listSearchIndexes(KNOWLEDGE_INDEX).toArray().catch(() => []);
    if (existing.length) console.log(`El índice ${KNOWLEDGE_INDEX} ya existe (estado: ${(existing[0] as { status?: string }).status ?? "?"}).`);
    else {
      await col.createSearchIndex({ name: KNOWLEDGE_INDEX, type: "vectorSearch", definition: knowledgeIndexDefinition });
      console.log(`Índice ${KNOWLEDGE_INDEX} creado; Atlas tarda un par de minutos en tenerlo listo.`);
    }
    await mongoose.disconnect();
    return;
  }

  // 1. Fragmentos de todas las entradas indexables (no las sustituidas por una versión más nueva)
  const books = await Book.find({}).select("name key owner").lean<{ _id: mongoose.Types.ObjectId; name: string; key: string; owner?: unknown }[]>();
  const bookName = new Map(books.map((b) => [String(b._id), b.name]));
  // Sigla → libro oficial, para asociar cada guía al libro de su cabecera («book: XPHB»)
  const officialByKey = new Map(books.filter((b) => !b.owner).map((b) => [b.key.toUpperCase(), b._id]));
  let query = BookEntry.find({ kind: { $in: INDEXED_KINDS }, superseded: { $ne: true } })
    .select("book key kind name nameEs description descriptionEs parent data.level")
    .sort({ book: 1, key: 1 })
    .lean<EntryRow[]>();
  if (limit > 0) query = query.limit(limit);
  const entries = (await query).filter((e) => bookName.has(String(e.book)));

  // Nombres de las entradas de las que dependen (la clase de cada rasgo, la especie de cada linaje), para la cabecera
  const parents = await BookEntry.find({ kind: { $in: ["class", "subclass", "species"] } })
    .select("book key name nameEs")
    .lean<{ book: mongoose.Types.ObjectId; key: string; name: string; nameEs?: string }[]>();
  const parentName = new Map(parents.map((p) => [`${p.book}|${p.key}`, bilingualName(p.name, p.nameEs || null)]));

  const wanted: KnowledgeDoc[] = [];
  const perKind = new Map<string, number>();
  for (const e of entries) {
    const chunks = entryChunks({
      kind: e.kind, name: e.name, nameEs: e.nameEs || null, bookName: bookName.get(String(e.book))!,
      description: e.description ?? "", descriptionEs: e.descriptionEs ?? "",
      parentName: e.parent ? parentName.get(`${e.parent.book}|${e.parent.key}`) ?? null : null,
      level: typeof e.data?.level === "number" && (e.kind === "classFeature" || e.kind === "subclassFeature") ? e.data.level : null,
    });
    chunks.forEach((text, index) => {
      wanted.push({
        _id: `${e.book}|${e.key}|${index}`, book: e.book, entryKey: e.key, kind: e.kind, index, text, model: cfg.model,
        hash: createHash("sha1").update(`${cfg.model}\n${text}`).digest("hex"),
      });
    });
    perKind.set(e.kind, (perKind.get(e.kind) ?? 0) + chunks.length);
  }

  // 1b. Guías propias (knowledge/**/*.md, salvo el README): mismas reglas de libros que el catálogo
  const guidesDir = path.resolve("knowledge");
  const guideFiles = limit > 0 ? [] : listMarkdown(guidesDir);
  for (const file of guideFiles) {
    const rel = path.relative(guidesDir, file).split(path.sep).join("/");
    const guide = parseGuide(rel, readFileSync(file, "utf8"));
    if (!guide) continue;
    const book = officialByKey.get(guide.book);
    if (!book) {
      console.warn(`  ${rel}: no hay ningún libro oficial con la sigla ${guide.book}; se omite.`);
      continue;
    }
    const chunks = guideChunks(guide);
    chunks.forEach((text, index) => {
      wanted.push({
        _id: `guide|${rel}|${index}`, book, entryKey: `guide:${rel}`, kind: GUIDE_KIND, index, text, model: cfg.model,
        hash: createHash("sha1").update(`${cfg.model}
${text}`).digest("hex"),
      });
    });
    perKind.set(GUIDE_KIND, (perKind.get(GUIDE_KIND) ?? 0) + chunks.length);
  }

  // 2. Qué hay que calcular (nuevo o cambiado) y qué sobra (entradas borradas o con menos fragmentos)
  const stored = await col.find({}, { projection: { hash: 1 } }).toArray();
  const storedHash = new Map(stored.map((d) => [d._id, d.hash]));
  const toEmbed = wanted.filter((w) => storedHash.get(w._id) !== w.hash);
  const wantedIds = new Set(wanted.map((w) => w._id));
  const toDelete = limit > 0 ? [] : stored.filter((d) => !wantedIds.has(d._id)).map((d) => d._id);

  const textBytes = wanted.reduce((n, w) => n + Buffer.byteLength(w.text), 0);
  console.log(`Guías en knowledge/: ${guideFiles.length}.`);
  console.log(`Entradas: ${entries.length}. Fragmentos: ${wanted.length} (texto medio ${Math.round(textBytes / Math.max(wanted.length, 1))} bytes).`);
  console.log("Por tipo:", Object.fromEntries([...perKind].sort((a, b) => b[1] - a[1])));
  console.log(`Ocupación estimada en Atlas: ${mb(textBytes + wanted.length * BYTES_PER_CHUNK)}.`);
  console.log(`Ya guardados: ${stored.length}. Por calcular (nuevos o cambiados): ${toEmbed.length}. Por borrar: ${toDelete.length}.`);

  // 3. Velocidad del modelo con una muestra, para estimar cuánto tardará
  const sample = toEmbed.slice(0, BATCH);
  if (sample.length) {
    try {
      const t = Date.now();
      const [first] = await embed(sample.map((s) => s.text), cfg);
      const perChunk = (Date.now() - t) / sample.length;
      if (first.length !== EMBED_DIMENSIONS) throw new Error(`${cfg.model} da vectores de ${first.length} dimensiones, no ${EMBED_DIMENSIONS}.`);
      console.log(`${cfg.model}: ${first.length} dimensiones, ~${perChunk.toFixed(0)} ms por fragmento → unos ${Math.ceil((perChunk * toEmbed.length) / 60000)} min en total.`);
    } catch (err) {
      console.log(`No se ha podido medir ${cfg.model} (${(err as Error).message}). ¿Está descargado? → ollama pull ${cfg.model}`);
      if (apply) throw err;
    }
  }

  if (!apply) {
    console.log("\nSimulación: no se ha escrito nada. Añade --apply para calcular y guardar.");
    await mongoose.disconnect();
    return;
  }

  // 4. Calcular y guardar por lotes (si se corta, al relanzarlo sigue donde se quedó gracias al hash)
  let done = 0;
  for (let i = 0; i < toEmbed.length; i += BATCH) {
    const batch = toEmbed.slice(i, i + BATCH);
    const vectors = await embed(batch.map((b) => b.text), cfg);
    await col.bulkWrite(
      batch.map((doc, j) => ({
        replaceOne: { filter: { _id: doc._id }, replacement: { ...doc, embedding: Binary.fromFloat32Array(vectors[j]) }, upsert: true },
      })),
      { ordered: false },
    );
    done += batch.length;
    if (done % (BATCH * 20) === 0 || done === toEmbed.length) console.log(`  ${done}/${toEmbed.length}`);
  }
  if (toDelete.length) await col.deleteMany({ _id: { $in: toDelete } });
  console.log(`Hecho: ${toEmbed.length} fragmentos guardados y ${toDelete.length} borrados.`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
