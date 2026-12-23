// Importa una fuente de 5etools (por defecto el Player's Handbook 2024, XPHB) como libro oficial en MongoDB.
// Es idempotente: reimportar actualiza lo existente y borra lo que ya no llega.
// Uso: npm run import:5etools -- --data <carpeta data de 5etools> [--source XPHB] [--only tipo,tipo] [--srd-only] [--dry-run]
// Con --homebrew <archivo> se añade una clase de homebrew en formato 5etools; la fuente sale de su `_meta`.
// Con --only solo se importan (y se borran) entradas de esos tipos; p. ej. las tablas de nombres de la Guía de Xanathar:
// npm run import:5etools -- --data <carpeta> --source XGE --only nameTable
// Con --foundry-only solo se actualizan los datos de FoundryVTT y los nombres de los rasgos de especie de entradas que ya
// existen, sin crear, borrar ni tocar textos. Admite varias fuentes («XPHB,TCE») o «all», todos los libros oficiales cargados, y con
// --backup <archivo> guarda antes lo que va a cambiar:
// npm run import:5etools -- --data <carpeta> --source all --foundry-only --backup copia.json --dry-run
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

import { connectDB } from "../lib/models/mongodb";
import { Book } from "../lib/models/Book";
import { BookEntry, ENTRY_KINDS } from "../lib/models/BookEntry";
import { withHomebrew, type Homebrew } from "../lib/rules/import/homebrew";
import {
  BOOK_PLACEHOLDER, classSpellKeys, normalizeAll, relinkRefs, textChoiceFeatures, unreachableFeatures, type RawFiles,
} from "../lib/rules/import/normalize";
import { planFoundry, planImport, type StoredFoundry } from "../lib/rules/import/plan";
import { matchFoundry, type FoundryFiles } from "../lib/rules/import/foundry";
import { normalizeName } from "../lib/rules/schemas";
import { FEATURE_CHOICES, SPECIFIED_CHOICES } from "../lib/rules/dnd2024/levels/featureChoices";
import es from "../lib/rules/i18n/es.json";
import type { SpellData } from "../lib/rules/types";

const SRD_ATTRIBUTION =
  'This work includes material from the System Reference Document 5.2 ("SRD 5.2") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.';
const BOOK_NAMES: Record<string, string> = {
  XPHB: "Manual del Jugador 2024",
  XDMG: "Manual del Dungeon Master 2024",
  XMM: "Manual de Monstruos 2025",
  XGE: "Guía de Xanathar para todo",
  TCE: "El caldero de Tasha para todo",
  MPMM: "Mordenkainen presenta: Monstruos del multiverso",
  ERLW: "Eberron: Renacer tras la Última Guerra",
  VRGR: "Guía de Van Richten sobre Ravenloft",
  EFA: "Eberron: Forja del Artífice",
  BMT: "El Libro de las Muchas Cosas",
  DSOTDQ: "Dragonlance: La sombra de la Reina de los Dragones",
  COS: "La maldición de Strahd",
  BGDIA: "Baldur's Gate: Descenso a Avernus",
  PHB: "Manual del Jugador 2014",
  DMG: "Guía del Dungeon Master 2014",
  MM: "Manual de Monstruos 2014",
};
// Libros de apoyo que no se ofrecen como libros de reglas
const UNLISTED = new Set<string>();
const BATCH = 500;

function fail(msg: string): never {
  console.error(msg);
  process.exit(1);
}

function parseArgs(argv: string[]) {
  const o = { data: "", source: "XPHB", homebrew: "", srdOnly: false, dryRun: false, foundryOnly: false, backup: "", only: [] as string[] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--data") o.data = argv[++i] ?? "";
    else if (a === "--source") o.source = argv[++i] ?? "";
    else if (a === "--homebrew") o.homebrew = argv[++i] ?? "";
    else if (a === "--only") o.only = (argv[++i] ?? "").split(",").map((k) => k.trim()).filter(Boolean);
    else if (a === "--srd-only") o.srdOnly = true;
    else if (a === "--foundry-only") o.foundryOnly = true;
    else if (a === "--backup") o.backup = argv[++i] ?? "";
    else if (a === "--dry-run") o.dryRun = true;
    else fail(`Argumento desconocido: ${a}`);
  }
  if (!o.data) fail("Falta --data <carpeta data de 5etools>.");
  if (!o.source) fail("Falta el valor de --source.");
  if (!existsSync(o.data)) fail(`No existe la carpeta: ${o.data}`);
  if (o.homebrew && !existsSync(o.homebrew)) fail(`No existe el archivo: ${o.homebrew}`);
  if (o.backup && existsSync(o.backup)) fail(`Ya existe el archivo: ${o.backup}`);
  if (o.foundryOnly && !o.dryRun && !o.backup) fail("Con --foundry-only hace falta --backup <archivo>.");
  const unknown = o.only.filter((k) => !(ENTRY_KINDS as readonly string[]).includes(k));
  if (unknown.length) fail(`Tipos desconocidos en --only: ${unknown.join(", ")}`);
  return o;
}

/** Lee un JSON; si no existe devuelve `undefined`. */
function readJson<T>(file: string): T | undefined {
  return existsSync(file) ? (JSON.parse(readFileSync(file, "utf8")) as T) : undefined;
}

/** Todos los `<prefijo>*.json` de una carpeta (los `fluff-` y `foundry` no empiezan por el prefijo). */
function readAll<T>(dir: string, prefix: string): T[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.startsWith(prefix) && f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(path.join(dir, f), "utf8")) as T);
}

// El texto de presentación de las clases (`fluff`) no está en el SRD: con --srd-only no se usa y la descripción
// de la clase es un resumen hecho con sus datos
function loadRaw(data: string, srdOnly: boolean): RawFiles {
  const j = <T>(f: string) => readJson<T>(path.join(data, f)) as T;
  return {
    races: j("races.json"),
    backgrounds: j("backgrounds.json"),
    feats: j("feats.json"),
    items: j("items.json"),
    itemsBase: j("items-base.json"),
    languages: j("languages.json"),
    skills: j("skills.json"),
    spells: readAll(path.join(data, "spells"), "spells-"),
    spellSources: j("spells/sources.json"),
    classes: readAll(path.join(data, "class"), "class-"),
    classFluff: srdOnly ? [] : readAll(path.join(data, "class"), "fluff-class-"),
    // La presentación de los trasfondos tampoco está en el SRD
    backgroundFluff: srdOnly ? undefined : j("fluff-backgrounds.json"),
    optionalFeatures: j("optionalfeatures.json"),
    names: j("names.json"),
    actions: j("actions.json"),
    conditions: j("conditionsdiseases.json"),
    bestiary: readAll(path.join(data, "bestiary"), "bestiary-"),
  };
}

/** Nombre original de la fuente en `books.json` o `adventures.json`. */
function officialName(data: string, source: string): string | undefined {
  const list = (f: string, key: string) => readJson<Record<string, { source: string; name: string }[]>>(path.join(data, f))?.[key] ?? [];
  return [...list("books.json", "book"), ...list("adventures.json", "adventure")].find((b) => b.source.toUpperCase() === source)?.name;
}

function loadFoundry(data: string): FoundryFiles {
  const j = <T>(f: string) => readJson<T>(path.join(data, f));
  return {
    feats: j("foundry-feats.json"),
    optionalFeatures: j("foundry-optionalfeatures.json"),
    items: j("foundry-items.json"),
    races: j("foundry-races.json"),
    backgrounds: j("foundry-backgrounds.json"),
    classes: j("class/foundry.json"),
    spells: j("spells/foundry.json"),
  };
}

const count = (xs: string[]) => {
  const m = new Map<string, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m.entries()].sort(([a], [b]) => a.localeCompare(b));
};

/** Actualiza solo los datos de FoundryVTT de lo ya importado. */
async function updateFoundry(args: ReturnType<typeof parseArgs>) {
  const raw = loadRaw(args.data, false);
  const files = loadFoundry(args.data);
  await connectDB();
  const wanted = args.source.toUpperCase().split(",");
  const books = (await Book.find({ owner: null }).select("key").lean()) as unknown as { _id: mongoose.Types.ObjectId; key: string }[];
  const plans: { book: mongoose.Types.ObjectId; key: string; changes: StoredFoundry[]; before: StoredFoundry[] }[] = [];
  console.log(`\nDatos de FoundryVTT${args.dryRun ? " (simulación, no se escribe nada)" : ""}`);
  for (const { _id, key } of books.filter((b) => wanted.includes("ALL") || wanted.includes(b.key.toUpperCase()))) {
    const { entries } = normalizeAll(raw, key.toUpperCase());
    const docs = (await BookEntry.find({ book: _id }).select("key foundry data.traits").lean()) as unknown as { key: string; foundry?: unknown; data?: { traits?: string[] } }[];
    const stored = docs.map((d) => ({ key: d.key, foundry: d.foundry, traits: d.data?.traits }));
    const changes = planFoundry(stored, entries, matchFoundry(entries, files));
    const had = new Map(stored.map((s) => [s.key, s]));
    plans.push({ book: _id, key, changes, before: changes.map((c) => had.get(c.key)!) });
    console.log(`\n${key}: ${changes.length} de ${docs.length} entradas`);
    const label = (c: StoredFoundry) => `${c.key.split(":")[0]}: ${!c.foundry ? "solo rasgos" : had.get(c.key)?.foundry ? "datos que cambian" : "datos nuevos"}`;
    for (const [l, n] of count(changes.map(label))) console.log(`  ${l}: ${n}`);
    for (const c of changes) if (c.foundry && had.get(c.key)?.foundry) console.log(`    cambia ${c.key}`);
  }
  if (!args.dryRun) {
    writeFileSync(args.backup, JSON.stringify(plans.map(({ key, before }) => ({ key, before }))));
    for (const { book, changes } of plans) {
      if (!changes.length) continue;
      await BookEntry.bulkWrite(changes.map((c) => ({ updateOne: {
        filter: { book, key: c.key }, update: { $set: { ...(c.foundry ? { foundry: c.foundry } : {}), ...(c.traits ? { "data.traits": c.traits } : {}) } },
      } })));
    }
  }
  await mongoose.disconnect();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.foundryOnly) return updateFoundry(args);
  const brew = args.homebrew ? (readJson<Homebrew>(args.homebrew) as Homebrew) : null;
  const brewSource = brew?._meta?.sources?.[0];
  if (brew && !brewSource) fail("El archivo de homebrew no declara su fuente en _meta.sources.");
  const source = (brewSource?.json ?? args.source).toUpperCase();
  const dict = es as Record<string, string>;

  const raw = loadRaw(args.data, args.srdOnly);
  const normalized = normalizeAll(brew ? withHomebrew(raw, brew) : raw, source);
  const wanted = (kind: string) => args.only.length === 0 || args.only.includes(kind);
  const entries = normalized.entries.filter((e) => wanted(e.kind));
  const errors = normalized.errors.filter((e) => wanted(e.key.split(":")[0]));
  const foundry = matchFoundry(entries, loadFoundry(args.data));

  await connectDB();
  const bookFilter = { owner: null, key: source };
  const existingBook = await Book.findOne(bookFilter).select("_id").lean();
  const existingKeys = existingBook
    ? ((await BookEntry.find({ book: existingBook._id }).select("key").lean()) as { key: string }[]).map((e) => e.key)
      .filter((k) => wanted(k.split(":")[0]))
    : [];
  const { upserts, deletes } = planImport(existingKeys, entries, { srdOnly: args.srdOnly });
  const existing = new Set(existingKeys);
  const created = upserts.filter((e) => !existing.has(e.key)).length;
  const updated = upserts.length - created;

  if (!args.dryRun) {
    const book = await Book.findOneAndUpdate(
      bookFilter,
      {
        $set: {
          systemId: "dnd-2024",
          visibility: "public",
          listed: !UNLISTED.has(source),
          license: args.srdOnly
            ? { type: "srd", attribution: SRD_ATTRIBUTION, sourceUrl: "https://www.dndbeyond.com/srd" }
            : {
                type: "official",
                attribution: brewSource ? [...(brewSource.authors ?? []), ...(brewSource.convertedBy ?? [])].join(", ") : "",
                sourceUrl: brewSource?.url ?? "",
              },
        },
        // El nombre solo se pone al crear el libro, para no pisar un nombre cambiado después
        $setOnInsert: { owner: null, key: source, language: "es", name: BOOK_NAMES[source] ?? brewSource?.full ?? officialName(args.data, source) ?? source },
      },
      { upsert: true, returnDocument: "after" },
    );
    const bookId = String(book._id);
    // Las referencias llevan un libro provisional que se sustituye por el id real
    // Referencias a otros libros: por clave y, los conjuros sin fuente, por nombre (a igual nombre, el de 2024)
    const officialBooks = (await Book.find({ owner: null }).select("_id").lean()).map((b) => b._id);
    const docs = (await BookEntry.find({ book: { $in: officialBooks } }).select("book key").lean()) as { book: unknown; key: string }[];
    const refByKey = new Map<string, { book: string; key: string }>();
    const spellByName = new Map<string, { book: string; key: string }>();
    for (const d of docs) {
      const target = { book: String(d.book), key: d.key };
      refByKey.set(d.key, target);
      if (!d.key.startsWith("spell:")) continue;
      const name = d.key.replace(/^spell:/, "").split("|")[0];
      if (!spellByName.has(name) || d.key.endsWith("|xphb")) spellByName.set(name, target);
    }
    const own = new Set(normalized.entries.map((e) => e.key));
    const withBook = (data: unknown) => JSON.parse(
      relinkRefs(JSON.stringify(data), { own, byKey: (k) => refByKey.get(k), spellByName: (n) => spellByName.get(n) })
        .replaceAll(JSON.stringify(BOOK_PLACEHOLDER), JSON.stringify(bookId)),
    );

    for (let i = 0; i < upserts.length; i += BATCH) {
      const ops = upserts.slice(i, i + BATCH).map((e) => {
        const nameEs = dict[e.key] ?? "";
        const $set: Record<string, unknown> = {
          kind: e.kind,
          identifier: e.identifier,
          name: e.name,
          nameEs,
          nameLower: normalizeName(nameEs || e.name),
          description: e.description,
          srd52: e.srd52,
          page: e.page,
          data: withBook(e.data),
        };
        const $unset: Record<string, 1> = {};
        if (e.parent) $set.parent = { book: book._id, key: e.parent.key };
        else $unset.parent = 1;
        if (e.superseded) $set.superseded = true;
        else $unset.superseded = 1;
        if (e.lore) $set.lore = e.lore;
        else $unset.lore = 1;
        const f = foundry.get(e.key);
        if (f) $set.foundry = f;
        else $unset.foundry = 1;
        return {
          updateOne: {
            filter: { book: book._id, key: e.key },
            update: { $set, ...(Object.keys($unset).length ? { $unset } : {}) },
            upsert: true,
          },
        };
      });
      await BookEntry.bulkWrite(ops);
    }
    // Una clase de homebrew con lista propia también usa conjuros de otros libros: se añade a sus clases
    for (const c of (brew?.class ?? []) as Record<string, unknown>[]) {
      const { id, keys } = classSpellKeys(c);
      if (keys.length) await BookEntry.updateMany({ kind: "spell", key: { $in: keys } }, { $addToSet: { "data.classes": id } });
    }
    for (let i = 0; i < deletes.length; i += BATCH) {
      await BookEntry.deleteMany({ book: book._id, key: { $in: deletes.slice(i, i + BATCH) } });
    }
  }

  // ---------- informe ----------
  console.log(`\nImportación de ${source}${args.dryRun ? " (simulación, no se escribe nada)" : ""}${args.srdOnly ? " [solo SRD]" : ""}${args.only.length ? ` [solo ${args.only.join(", ")}]` : ""}`);
  console.log("\nEntradas por tipo:");
  for (const [kind, n] of count(upserts.map((e) => e.kind))) console.log(`  ${kind}: ${n}`);
  console.log(`\nTotal: ${upserts.length} | creadas: ${created} | actualizadas: ${updated} | borradas: ${deletes.length}`);
  console.log(`Con datos de Foundry: ${upserts.filter((e) => foundry.has(e.key)).length}`);
  console.log(`Errores de validación: ${errors.length}`);
  for (const e of errors) console.log(`  ${e.key}: ${e.errors.join("; ")}`);

  const untranslated = upserts.filter((e) => !dict[e.key]);
  console.log(`\nSin traducción: ${untranslated.length} de ${upserts.length}`);
  for (const [kind] of count(untranslated.map((e) => e.kind))) {
    const keys = untranslated.filter((e) => e.kind === kind).map((e) => e.key);
    if (["spell", "item", "classFeature", "subclassFeature"].includes(kind)) console.log(`  ${kind}: ${keys.length}`);
    else console.log(`  ${kind} (${keys.length}): ${keys.join(", ")}`);
  }
  // Un conjuro sin ninguna clase (falta en `spells/sources.json`) no aparece en ninguna lista de conjuros
  const classless = upserts.filter((e) => e.kind === "spell"
    && !(e.data as SpellData).classes.some((c) => !c.startsWith("subclass:")));
  if (wanted("spell")) {
    console.log(`\nConjuros sin clase: ${classless.length}`);
    for (const e of classless) console.log(`  ${e.key}`);
  }
  const textChoices = textChoiceFeatures(upserts, SPECIFIED_CHOICES);
  console.log(`\nRasgos con elección en texto sin especificación: ${textChoices.length}`);
  for (const key of textChoices) console.log(`  ${key}`);
  // Con --only puede faltar la clase o la subclase que cuelga los rasgos: solo tiene sentido con todo importado
  if (!args.only.length) {
    const unreachable = unreachableFeatures(upserts, Object.keys(FEATURE_CHOICES));
    console.log(`
Rasgos inalcanzables desde su clase o subclase: ${unreachable.length}`);
    for (const key of unreachable) console.log(`  ${key}`);
  }

  console.log("\nLa caché del catálogo se renueva en 1 hora (o borra .next/cache).");

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
