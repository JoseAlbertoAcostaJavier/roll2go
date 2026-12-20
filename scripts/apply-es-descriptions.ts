// Aplica los textos y nombres en español de lib/rules/i18n a las entradas de todos los libros oficiales,
// sean SRD o no. Solo actualiza los campos con traducción disponible que hayan cambiado.
// Uso: npm run apply:es-descriptions        (simulación: informa y no escribe)
//      npm run apply:es-descriptions -- --apply
import mongoose from "mongoose";

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

import { connectDB } from "../lib/models/mongodb";
import { Book } from "../lib/models/Book";
import { BookEntry } from "../lib/models/BookEntry";
import descriptions from "../lib/rules/i18n/es-descriptions.json";
import names from "../lib/rules/i18n/es.json";
import lore from "../lib/rules/i18n/es-lore.json";
import { normalizeName } from "../lib/rules/schemas";
import { ENTRY_KINDS } from "../lib/rules/types";

type Row = { _id: mongoose.Types.ObjectId; key: string; descriptionEs?: string; loreEs?: string; nameEs?: string; nameLower?: string };

async function main() {
  const apply = process.argv.includes("--apply");
  const texts = descriptions as Record<string, string>;
  const translatedNames = names as Record<string, string>;
  const translatedLore = lore as Record<string, string>;
  // Algunas etiquetas de interfaz, como subclassTitle, también llevan fuente, pero no son BookEntry.
  const entryKinds = new Set<string>(ENTRY_KINDS);
  const keys = [...new Set([...Object.keys(texts), ...Object.keys(translatedNames), ...Object.keys(translatedLore)])].filter(
    (key) => key.includes("|") && entryKinds.has(key.split(":")[0]),
  );
  await connectDB();

  const books = await Book.find({ owner: null }).select("_id").lean<{ _id: mongoose.Types.ObjectId }[]>();
  if (!books.length) throw new Error("No hay libros oficiales importados.");

  const rows = await BookEntry.find({ book: { $in: books.map((b) => b._id) }, key: { $in: keys } })
    .select("key descriptionEs loreEs nameEs nameLower")
    .lean<Row[]>();
  const found = new Map(rows.map((r) => [r.key, r]));

  const missing = keys.filter((k) => !found.has(k));
  const pending = rows.flatMap((row) => {
    const fields: Partial<Pick<Row, "descriptionEs" | "loreEs" | "nameEs" | "nameLower">> = {};
    const text = texts[row.key];
    const name = translatedNames[row.key];
    if (text !== undefined && row.descriptionEs !== text) fields.descriptionEs = text;
    const narrative = translatedLore[row.key];
    if (narrative !== undefined && row.loreEs !== narrative) fields.loreEs = narrative;
    if (name !== undefined) {
      if (row.nameEs !== name) fields.nameEs = name;
      const lower = normalizeName(name);
      if (row.nameLower !== lower) fields.nameLower = lower;
    }
    return Object.keys(fields).length ? [{ row, fields }] : [];
  });
  const replaced = pending.filter(({ row, fields }) => row.descriptionEs && fields.descriptionEs !== undefined);

  console.log(`Claves traducidas: ${keys.length} · encontradas: ${rows.length} · por actualizar: ${pending.length}`);
  console.log(`Sin entrada en la base: ${missing.length}`, missing.slice(0, 20));
  console.log(`Con otro texto en español (se sustituirían): ${replaced.length}`, replaced.map(({ row }) => row.key).slice(0, 20));

  if (!apply) {
    console.log("\nSimulación: no se ha escrito nada. Usa --apply para guardar.");
  } else if (pending.length) {
    const result = await BookEntry.bulkWrite(pending.map(({ row, fields }) => ({
      updateOne: { filter: { _id: row._id }, update: { $set: fields } },
    })));
    console.log(`\nActualizadas: ${result.modifiedCount}`);
  }
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
