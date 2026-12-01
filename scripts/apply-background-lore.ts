// Añade a los trasfondos oficiales ya importados su presentación narrativa (`lore`), leída de `fluff-backgrounds.json` de
// 5etools, sin reimportar nada más. Incluye todos los libros oficiales y trasfondos, sean SRD o no.
// Solo actualiza `lore` cuando hay un texto disponible distinto del almacenado.
// Uso: npm run apply:background-lore -- [--data <carpeta data de 5etools>]        (simulación: informa y no escribe)
//      npm run apply:background-lore -- [--data <carpeta>] --apply
import { readFileSync } from "node:fs";
import path from "node:path";
import mongoose from "mongoose";

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

import { connectDB } from "../lib/models/mongodb";
import { Book } from "../lib/models/Book";
import { BookEntry } from "../lib/models/BookEntry";
import { backgroundLore } from "../lib/rules/import/normalize";

type Row = { _id: mongoose.Types.ObjectId; key: string; book: mongoose.Types.ObjectId; lore?: string };

async function main() {
  const apply = process.argv.includes("--apply");
  const flag = process.argv.indexOf("--data");
  const dir = flag >= 0 ? process.argv[flag + 1] : path.resolve("../5etools/5etools-src/data");
  const file = JSON.parse(readFileSync(path.join(dir, "fluff-backgrounds.json"), "utf8")) as { backgroundFluff: unknown[] };
  const lore = backgroundLore(file.backgroundFluff);

  await connectDB();
  const books = await Book.find({ owner: null }).select("key").lean<{ _id: mongoose.Types.ObjectId; key: string }[]>();
  const names = new Map(books.map((b) => [String(b._id), b.key]));
  const rows = await BookEntry.find({ book: { $in: books.map((b) => b._id) }, kind: "background" }).select("key book lore").lean<Row[]>();

  const changes = rows.flatMap((row) => {
    const text = lore.get(row.key);
    return text && text !== row.lore ? [{ row, text }] : [];
  });
  const missing = rows.filter((r) => !lore.has(r.key));

  const perBook = new Map<string, number>();
  for (const { row } of changes) {
    const b = names.get(String(row.book)) ?? "?";
    perBook.set(b, (perBook.get(b) ?? 0) + 1);
  }
  console.log(`Trasfondos oficiales: ${rows.length} · con presentación en 5etools: ${rows.length - missing.length} · por actualizar: ${changes.length}`);
  console.log("Por libro:", Object.fromEntries([...perBook].sort((a, b) => b[1] - a[1])));
  console.log(`Sin presentación (se dejan como están): ${missing.length}`, missing.slice(0, 15).map((r) => r.key));
  console.log("Ejemplo:", changes[0] ? `${changes[0].row.key}\n${changes[0].text.slice(0, 300)}…` : "—");

  if (!apply) {
    console.log("\nSimulación: no se ha escrito nada. Usa --apply para guardar.");
  } else if (changes.length) {
    const result = await BookEntry.bulkWrite(changes.map(({ row, text }) => ({ updateOne: { filter: { _id: row._id }, update: { $set: { lore: text } } } })));
    console.log(`\nActualizados: ${result.modifiedCount}`);
  }
  await mongoose.disconnect();
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
