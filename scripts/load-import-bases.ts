// Carga en MongoDB (colecciones ImportBase e ImportSource) lo oficial en formato de 5etools, que el importador de la web usa
// para resolver las copias y para ofrecer los libros oficiales. No toca ningún libro. Se puede repetir: solo escribe lo que cambia.
// Uso: npm run load:import-bases -- --data <carpeta data de 5etools> [--dry-run]
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

import { connectDB } from "../lib/models/mongodb";
import { ImportBase, ImportSource } from "../lib/models/ImportBase";
import { BASE_PROPS, baseKey, baseLookup, type BaseProp } from "../lib/rules/import/bases";
import { kindOfProp } from "../lib/rules/import/kinds";
import { isBook2024 } from "../lib/rules/dnd2024/optionFilters";

type Rec = Record<string, unknown>;
type Doc = { prop: BaseProp; lookup: string; key: string; source: string; hash: string; data: Rec };
type SpellLists = Record<string, Record<string, { class?: { name: string; source: string }[]; classVariant?: { name: string; source: string }[] }>>;

const FILES = ["races.json", "backgrounds.json", "fluff-backgrounds.json", "feats.json", "items.json", "items-base.json", "languages.json", "optionalfeatures.json", "actions.json", "conditionsdiseases.json"];
const FOLDERS = [["spells", /^spells-/], ["class", /^(?:fluff-)?class-/], ["bestiary", /^bestiary-/]] as const;
const BATCH = 500;
// Lo que solo acompaña a otra cosa no hace que un libro se ofrezca
const LOOSE = new Set(["classFeature", "subclassFeature"]);

const read = (...parts: string[]) => JSON.parse(readFileSync(path.join(...parts), "utf8")) as Rec;

function loadDocs(data: string): Doc[] {
  const files = [
    ...FILES.map((f) => read(data, f)),
    ...FOLDERS.flatMap(([dir, name]) => readdirSync(path.join(data, dir)).filter((f) => name.test(f) && f.endsWith(".json")).sort().map((f) => read(data, dir, f))),
  ];
  const lists = read(data, "spells", "sources.json") as SpellLists;
  const docs = new Map<string, Doc>();
  for (const file of files) {
    for (const prop of BASE_PROPS) {
      for (const raw of (Array.isArray(file[prop]) ? file[prop] : []) as Rec[]) {
        if (!raw.name || !raw.source) continue;
        let item = raw;
        if (prop === "spell") {
          // 5etools guarda aparte qué clases tienen cada conjuro
          const listed = lists[String(raw.source)]?.[String(raw.name)];
          const classes = [...(listed?.class ?? []), ...(listed?.classVariant ?? [])];
          if (classes.length) item = { ...raw, classes: { ...(raw.classes as Rec | undefined), fromClassList: classes } };
        }
        let key = baseKey(prop, raw);
        for (let n = 2; docs.has(`${prop} ${key}`); n++) key = `${baseKey(prop, raw)}#${n}`;
        docs.set(`${prop} ${key}`, {
          prop, key, lookup: baseLookup(raw), source: String(raw.source), data: item,
          hash: createHash("sha1").update(JSON.stringify(item)).digest("base64url"),
        });
      }
    }
  }
  return [...docs.values()];
}

function loadSources(data: string, docs: Doc[]) {
  const published = new Map<string, { name: string; published?: string }>();
  for (const [file, prop] of [["adventures.json", "adventure"], ["books.json", "book"]])
    for (const b of read(data, file)[prop] as { source: string; name: string; published?: string }[]) published.set(b.source.toLowerCase(), b);
  const kinds = new Map<string, Set<string>>();
  for (const d of docs) {
    const kind = kindOfProp(d.prop);
    if (kind && !LOOSE.has(kind)) kinds.set(d.source, (kinds.get(d.source) ?? new Set()).add(kind));
  }
  return [...kinds].map(([source, set]) => {
    const id = source.toLowerCase();
    const book = published.get(id);
    return { id, source, name: book?.name ?? source, published: book?.published ?? "", edition: isBook2024(id) ? "2024" : "2014", kinds: [...set].sort() };
  });
}

async function main() {
  const args = process.argv.slice(2);
  const data = args[args.indexOf("--data") + 1] ?? "";
  const dryRun = args.includes("--dry-run");
  if (!args.includes("--data") || !existsSync(path.join(data, "books.json"))) throw new Error("Falta --data <carpeta data de 5etools>.");
  const docs = loadDocs(data);
  const sources = loadSources(data, docs);

  await connectDB();
  const stored = (await ImportBase.find({}).select("prop key hash").lean()) as unknown as { prop: string; key: string; hash: string }[];
  const had = new Map(stored.map((d) => [`${d.prop} ${d.key}`, d.hash]));
  const now = new Set(docs.map((d) => `${d.prop} ${d.key}`));
  const write = docs.filter((d) => had.get(`${d.prop} ${d.key}`) !== d.hash);
  const created = write.filter((d) => !had.has(`${d.prop} ${d.key}`)).length;
  const gone = stored.filter((d) => !now.has(`${d.prop} ${d.key}`));

  console.log(`\nBases del importador${dryRun ? " (simulación, no se escribe nada)" : ""}`);
  for (const prop of BASE_PROPS) console.log(`  ${prop}: ${docs.filter((d) => d.prop === prop).length}`);
  console.log(`\nTotal: ${docs.length} elementos de ${sources.length} libros, ${(docs.reduce((n, d) => n + JSON.stringify(d.data).length, 0) / 1e6).toFixed(1)} MB`);
  console.log(`Nuevos: ${created} | cambian: ${write.length - created} | se quitan: ${gone.length}`);
  const unnamed = sources.filter((s) => s.name === s.source).map((s) => s.source);
  if (unnamed.length) console.log(`Sin nombre (${unnamed.length}): ${unnamed.join(", ")}`);

  if (!dryRun) {
    for (let i = 0; i < write.length; i += BATCH)
      await ImportBase.bulkWrite(write.slice(i, i + BATCH).map((d) => ({ updateOne: { filter: { prop: d.prop, key: d.key }, update: { $set: d }, upsert: true } })));
    for (let i = 0; i < gone.length; i += BATCH)
      await ImportBase.deleteMany({ $or: gone.slice(i, i + BATCH).map(({ prop, key }) => ({ prop, key })) });
    await ImportSource.bulkWrite(sources.map((s) => ({ updateOne: { filter: { id: s.id }, update: { $set: s }, upsert: true } })));
    await ImportSource.deleteMany({ id: { $nin: sources.map((s) => s.id) } });
    console.log("Guardado.");
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
