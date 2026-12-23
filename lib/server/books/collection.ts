import "server-only";
// La colección de 5etools: los libros oficiales, de la base de datos, y los de la comunidad y Unearthed Arcana, de sus
// repositorios públicos. Solo se descarga de esas direcciones y archivos de sus índices, y no se envía ningún dato.
import { createHash } from "node:crypto";
import { unstable_cache } from "next/cache";
import { filterCollection, joinIndexes, repoOf, type CollectionItem, type CollectionRepo } from "@/lib/rules/import/collection";
import type { Homebrew } from "@/lib/rules/import/homebrew";
import { IMPORT_LIMITS } from "@/lib/rules/import/limits";
import { loadOfficial, loadSources } from "@/lib/server/books/importBases";
import { parseBrew } from "@/lib/server/books/importInput";
import { fail, type Result } from "@/lib/server/result";

type Repo = Exclude<CollectionRepo, "official">;
const REPOS: Repo[] = ["homebrew", "unearthed-arcana"];
const ROOT = "https://raw.githubusercontent.com/TheGiddyLimit";
const TIMEOUT = 15_000;
const DAY = 24 * 3600;
const MAX_DEPENDENCIES = 5;
const NOT_LISTED = fail(404, "Este libro no está en la colección.");
const DOWN = fail(502, "La colección de 5etools no responde. Inténtalo más tarde o sube el archivo.");

class TooBig extends Error {}

/** Los bytes de un archivo público, como mucho `max`. Lanza si no llega. */
async function download(repo: Repo, file: string, max: number): Promise<Buffer> {
  const res = await fetch(`${ROOT}/${repo}/master/${file.split("/").map(encodeURIComponent).join("/")}`, {
    redirect: "error", credentials: "omit", cache: "no-store", signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!res.ok || !res.body) throw new Error(`${repo}: respuesta ${res.status}`);
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Se cuenta lo que llega: la cabecera del tamaño puede faltar o mentir
  for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
    size += chunk.length;
    if (size > max) throw new TooBig();
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

const indexOf = async (repo: Repo, name: string): Promise<unknown> =>
  JSON.parse((await download(repo, `_generated/index-${name}.json`, IMPORT_LIMITS.bytes)).toString("utf8"));

// Si falla lanza, y así no se guarda en caché
const community = unstable_cache(async (): Promise<CollectionItem[]> => (await Promise.all(REPOS.map(async (repo) => {
  const [sources, props, meta, timestamps] = await Promise.all(["sources", "props", "meta", "timestamps"].map((n) => indexOf(repo, n)));
  return joinIndexes(repo, { sources, props, meta, timestamps });
}))).flat(), ["import-collection-v1"], { revalidate: DAY });

/** La lista entera. `communityDown`: no se ha podido leer la de los repositorios públicos y solo van los oficiales. */
export async function listCollection(): Promise<{ items: CollectionItem[]; communityDown: boolean }> {
  const [official, others] = await Promise.all([
    loadSources(),
    community().catch((err) => {
      console.error("No se ha podido leer la colección de 5etools:", err);
      return null;
    }),
  ]);
  const books = official.map((s): CollectionItem => ({
    path: `official:${s.source}`, name: s.name, authors: "", sources: [s.source], edition: s.edition, kinds: s.kinds, updatedAt: null,
  }));
  return { items: filterCollection([...books, ...(others ?? [])], { q: "", kind: "", edition: "", repo: "" }), communityDown: !others };
}

export type OpenedBrew = { brew: Homebrew; fileName: string; /** Cambia si cambia el contenido. */ hash: string; updatedAt: number | null };

/** Un libro de la colección, por su `path`. */
export async function openBrew(path: string): Promise<Result<OpenedBrew>> {
  if (path.startsWith("official:")) {
    const source = path.slice("official:".length);
    const official = await loadOfficial(source);
    return official ? { ok: true, ...official, fileName: source, updatedAt: null } : NOT_LISTED;
  }
  if (!REPOS.some((r) => path.startsWith(`${r}:`))) return NOT_LISTED;
  try {
    const item = (await community()).find((i) => i.path === path);
    if (!item) return NOT_LISTED;
    const { bytes, file } = await fetchItem(item, IMPORT_LIMITS.bytes);
    const parsed = await parseBrew(bytes);
    if (!parsed.ok) return parsed;
    return { ok: true, brew: parsed.brew, fileName: file.slice(file.indexOf("/") + 1), hash: createHash("sha256").update(bytes).digest("base64url"), updatedAt: item.updatedAt };
  } catch (err) {
    if (err instanceof TooBig) return fail(413, "El archivo no puede pesar más de 8 MB.");
    console.error("No se ha podido descargar un libro de 5etools:", err);
    return DOWN;
  }
}

async function fetchItem(item: CollectionItem, max: number) {
  const repo = repoOf(item.path) as Repo;
  const file = item.path.slice(repo.length + 1);
  return { file, bytes: await download(repo, file, max) };
}

/** Los otros archivos de la colección que un archivo dice necesitar (`_meta.dependencies`), hasta donde quepan. Sin ellos se sigue. */
export async function loadDependencies(brew: Homebrew): Promise<Homebrew[]> {
  const listed = (brew._meta as { dependencies?: unknown } | undefined)?.dependencies;
  const wanted = Object.values(typeof listed === "object" && listed ? listed : {}).flatMap((l) => (Array.isArray(l) ? l : []))
    .filter((s): s is string => typeof s === "string").map((s) => s.toLowerCase());
  if (!wanted.length) return [];
  const out: Homebrew[] = [];
  try {
    const bySource = new Map((await community()).flatMap((i) => i.sources.map((s) => [s.toLowerCase(), i] as const)));
    const items = [...new Set(wanted.flatMap((s) => bySource.get(s) ?? []))].slice(0, MAX_DEPENDENCIES);
    let left = IMPORT_LIMITS.bytes;
    for (const item of items) {
      try {
        const { bytes } = await fetchItem(item, left);
        left -= bytes.length;
        const parsed = await parseBrew(bytes);
        if (parsed.ok) out.push(parsed.brew);
      } catch (err) {
        if (!(err instanceof TooBig)) throw err;
      }
    }
  } catch (err) {
    console.error("No se han podido descargar las dependencias de un libro de 5etools:", err);
  }
  return out;
}
