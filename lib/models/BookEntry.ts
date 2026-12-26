import mongoose, { Schema } from "mongoose";
import { ENTRY_KINDS, type EntryKind } from "@/lib/rules/types";

// Tipos de entrada del catálogo: viven en lib/rules/types.ts (puro) y se reexportan aquí para los scripts
export { ENTRY_KINDS };
export type { EntryKind };

const BookEntrySchema = new Schema(
  {
    book: { type: Schema.Types.ObjectId, ref: "Book", required: true, index: true },
    kind: { type: String, enum: ENTRY_KINDS, required: true },
    // Tiene una versión más nueva: no se ofrece al elegir, pero los personajes que ya la usan la siguen leyendo
    superseded: { type: Boolean },
    // Clave estable en minúsculas, estilo 5etools ("elf|xphb"). Única por libro.
    key: { type: String, required: true, maxlength: 200 },
    // Identificador corto estilo Foundry ("elf")
    identifier: { type: String, default: "", maxlength: 120 },
    // Entrada de la que depende (legado -> especie, subclase -> clase, rasgo -> clase/subclase)
    parent: {
      type: new Schema(
        {
          book: { type: Schema.Types.ObjectId, ref: "Book", required: true },
          key: { type: String, required: true },
        },
        { _id: false },
      ),
      default: undefined,
    },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    nameEs: { type: String, default: "", trim: true, maxlength: 120 },
    // normalizeName(nameEs || name): minúsculas y sin tildes, para buscar
    nameLower: { type: String, required: true },
    description: { type: String, default: "", maxlength: 50000 }, // BBCode
    descriptionEs: { type: String, default: "", maxlength: 50000 },
    // Presentación narrativa aparte de las reglas (`fluff` de 5etools; por ahora, la de los trasfondos), BBCode
    lore: { type: String, default: "", maxlength: 50000 },
    loreEs: { type: String, default: "", maxlength: 50000 },
    srd52: { type: Boolean, default: false },
    // Página en el libro (5etools); null si no consta
    page: { type: Number, default: null },
    // Campos normalizados según `kind` (ver lib/rules/schemas.ts)
    data: { type: Schema.Types.Mixed, default: {} },
    // Imágenes que sube su autor: retrato para las listas e ilustración para la página (por ahora, en las criaturas)
    portraitId: { type: Schema.Types.ObjectId, ref: "CampaignImage" },
    imageId: { type: Schema.Types.ObjectId, ref: "CampaignImage" },
    // Activities y efectos de Foundry tal cual; solo para exportar
    foundry: { type: Schema.Types.Mixed },
    // Solo en lo importado de 5etools: fuente, huella de lo que llegó, si su dueño la ha cambiado y si ya no viene en el archivo
    origin: {
      type: new Schema({ source: String, hash: String, edited: Boolean, replaced: Boolean }, { _id: false }),
      default: undefined,
    },
  },
  { timestamps: true },
);

BookEntrySchema.index({ book: 1, key: 1 }, { unique: true });
BookEntrySchema.index({ book: 1, kind: 1, nameLower: 1 });
BookEntrySchema.index({ kind: 1, "parent.key": 1 });
BookEntrySchema.index({ "parent.book": 1, "parent.key": 1 });

// Como en Book: tras una recarga en caliente se descarta el modelo de antes de un cambio de esquema
const previous = mongoose.models.BookEntry;
if (previous && !previous.schema.path("portraitId")) mongoose.deleteModel("BookEntry");

export const BookEntry =
  mongoose.models.BookEntry || mongoose.model("BookEntry", BookEntrySchema);
