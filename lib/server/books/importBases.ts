import "server-only";
// Lo oficial en formato de 5etools, para resolver las copias de un archivo o importar un libro oficial entero.
import { createHash } from "node:crypto";
import { connectDB } from "@/lib/models/mongodb";
import { ImportBase, ImportSource } from "@/lib/models/ImportBase";
import { ITEM_PROPS, neededBases, rawFilesFrom, type BaseProp } from "@/lib/rules/import/bases";
import type { Homebrew } from "@/lib/rules/import/homebrew";
import type { RawFiles } from "@/lib/rules/import/normalize";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { EntryKind } from "@/lib/rules/types";

type BaseDoc = { prop: BaseProp; data: Record<string, unknown> };
export type OfficialSource = { source: string; name: string; published: string; edition: BookEdition; kinds: EntryKind[] };

// Lo que sigue el conversor: una copia de una copia de una copia…
const MAX_ROUNDS = 10;
const BATCH = 300;

/** Los originales que necesita un archivo, y los que estos copian a su vez. */
export async function loadBases(brew: Homebrew): Promise<RawFiles> {
  const found: BaseDoc[] = [];
  const asked = new Set<string>();
  let from = brew;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const wanted = neededBases(from).filter(({ prop, lookup }) => !asked.has(`${prop}:${lookup}`));
    if (!wanted.length) break;
    if (!round) await connectDB();
    const docs: BaseDoc[] = [];
    for (let i = 0; i < wanted.length; i += BATCH) {
      const $or = wanted.slice(i, i + BATCH).map(({ prop, lookup }) => {
        asked.add(`${prop}:${lookup}`);
        return { prop: { $in: ITEM_PROPS.includes(prop) ? ITEM_PROPS : [prop] }, lookup };
      });
      docs.push(...(await ImportBase.find({ $or }).select("prop data").lean()) as unknown as BaseDoc[]);
    }
    found.push(...docs);
    from = brewOf(docs);
  }
  return rawFilesFrom(found);
}

function brewOf(docs: BaseDoc[]): Homebrew {
  const brew: Homebrew = {};
  for (const { prop, data } of docs) (brew[prop] ??= []).push(data);
  return brew;
}

/** Un libro oficial como si fuera un archivo de 5etools; `null` si no se conoce la sigla. */
export async function loadOfficial(source: string): Promise<{ brew: Homebrew; hash: string } | null> {
  await connectDB();
  const info = await ImportSource.findOne({ id: source.toLowerCase() }).lean<OfficialSource>();
  if (!info) return null;
  const docs = (await ImportBase.find({ source: info.source }).select("prop data hash").lean()) as unknown as (BaseDoc & { hash: string })[];
  return {
    brew: { ...brewOf(docs), _meta: { sources: [{ json: info.source, full: info.name }], edition: info.edition === "2024" ? "one" : "classic" } },
    hash: createHash("sha256").update(docs.map((d) => d.hash).sort().join()).digest("base64url"),
  };
}

/** Los libros oficiales que se pueden importar. */
export async function loadSources(): Promise<OfficialSource[]> {
  await connectDB();
  return (await ImportSource.find({}).lean()) as unknown as OfficialSource[];
}
