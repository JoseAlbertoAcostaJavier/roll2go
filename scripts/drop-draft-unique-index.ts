// Quita el índice único (usuario + sistema + campaña) de la primera versión de los borradores de personaje: ahora un
// usuario puede tener varios del mismo sistema y campaña. No toca ningún borrador.
// Uso: npm run drop:draft-index               (simulación: dice si el índice existe y no escribe)
//      npm run drop:draft-index -- --apply
import mongoose from "mongoose";

// tsx no carga .env.local por sí solo
try {
  process.loadEnvFile(".env.local");
} catch {}

const INDEX = "owner_1_systemId_1_campaign_1";
const apply = process.argv.includes("--apply");

async function main() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("Falta MONGODB_URI.");
  await mongoose.connect(uri);
  const col = mongoose.connection.db!.collection("characterdrafts");
  const exists = (await col.indexes()).some((i) => i.name === INDEX);
  console.log(`Borradores: ${await col.countDocuments()}. Índice ${INDEX}: ${exists ? "existe" : "no existe"}.`);
  if (!exists) return;
  if (!apply) {
    console.log("Simulación: no se ha borrado nada. Repite con --apply para quitar el índice.");
    return;
  }
  await col.dropIndex(INDEX);
  console.log("Índice quitado.");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
