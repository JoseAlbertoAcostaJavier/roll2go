// Índices del historial del Asistente de Rol (colección assistantconversations, fase 6).
// Uso: npm run assistant:indexes                (simulación: dice qué crearía y no escribe)
//      npm run assistant:indexes -- --apply     (crea la colección y sus índices en Atlas)
//
// El modelo tiene `autoIndex: false` para que cargarlo no escriba en Atlas: los índices (uno único por usuario y
// contexto, y el TTL que borra las conversaciones caducadas) se crean aquí, una vez.

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

import mongoose from "mongoose";
import { connectDB } from "../lib/models/mongodb";
import { AssistantConversation, ASSISTANT_RETENTION_DAYS } from "../lib/models/AssistantConversation";

async function main() {
  const apply = process.argv.includes("--apply");
  await connectDB();
  const wanted = AssistantConversation.schema.indexes() as [Record<string, number>, Record<string, unknown>][];
  const name = AssistantConversation.collection.collectionName;
  const exists = (await mongoose.connection.db!.listCollections({ name }).toArray()).length > 0;
  const current = exists ? await AssistantConversation.collection.indexes() : [];

  console.log(`Colección ${name}: ${exists ? "existe" : "no existe (se creará)"}. Retención: ${ASSISTANT_RETENTION_DAYS} días.`);
  for (const [fields, options] of wanted) {
    const has = current.some((i) => JSON.stringify(i.key) === JSON.stringify(fields));
    console.log(`${has ? "ya existe" : "crear    "}  ${JSON.stringify(fields)} ${JSON.stringify(options)}`);
  }
  if (!apply) {
    console.log("\nSimulación: no se ha escrito nada. Para crearlos: npm run assistant:indexes -- --apply");
  } else {
    await AssistantConversation.createIndexes();
    console.log("\nÍndices creados.");
  }
  await mongoose.disconnect();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
