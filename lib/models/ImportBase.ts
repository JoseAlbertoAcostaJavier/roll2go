import mongoose, { Schema } from "mongoose";

/* Elementos oficiales en el formato de 5etools: los originales que copian los archivos de la comunidad y el contenido de los
   libros oficiales de la lista del importador. Los carga scripts/load-import-bases.ts y ninguna ruta los sirve tal cual. */
const ImportBaseSchema = new Schema({
  prop: { type: String, required: true },
  // «nombre|fuente» en minúsculas, como lo nombra una copia; se repite en rasgos y subclases
  lookup: { type: String, required: true },
  key: { type: String, required: true },
  source: { type: String, required: true, index: true },
  hash: { type: String, required: true },
  data: { type: Schema.Types.Mixed, required: true },
});
ImportBaseSchema.index({ prop: 1, key: 1 }, { unique: true });
ImportBaseSchema.index({ prop: 1, lookup: 1 });

const ImportSourceSchema = new Schema({
  // La sigla en minúsculas
  id: { type: String, required: true, unique: true },
  source: { type: String, required: true },
  name: { type: String, required: true },
  published: { type: String, default: "" },
  edition: { type: String, enum: ["2024", "2014"], required: true },
  // Tipos de entrada que trae (EntryKind)
  kinds: { type: [String], default: [] },
}, { id: false });

export const ImportBase = mongoose.models.ImportBase || mongoose.model("ImportBase", ImportBaseSchema);
export const ImportSource = mongoose.models.ImportSource || mongoose.model("ImportSource", ImportSourceSchema);
