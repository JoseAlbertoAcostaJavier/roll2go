import mongoose, { Schema } from "mongoose";
import { BOOK_ACCESS } from "@/lib/shared/bookAccess";

const BookSchema = new Schema(
  {
    // null = libro oficial de Roll2Go (SRD). Solo se crea por script/admin.
    owner: { type: Schema.Types.ObjectId, ref: "User", default: null, index: true },
    // Sigla de la fuente ("XPHB"). Única entre los oficiales; vacía en los de usuario.
    key: { type: String, default: "" },
    systemId: { type: String, required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, default: "", maxlength: 20000 }, // BBCode
    language: { type: String, default: "es", maxlength: 8 },
    // Reglas para las que está escrito un libro propio de D&D (en los oficiales se deduce de la sigla)
    edition: { type: String, enum: ["2024", "2014"] },
    // Quién lo ve (lib/shared/bookAccess.ts). Con contenido importado, siempre private.
    visibility: { type: String, enum: BOOK_ACCESS, default: "private", index: true },
    // Lo usan personajes y su autor lo ha borrado: ya no se ofrece, pero las fichas lo siguen leyendo
    archived: { type: Boolean, default: false },
    imageId: { type: Schema.Types.ObjectId, ref: "CampaignImage" },
    // Origen de cada importación de 5etools
    imports: { type: [Schema.Types.Mixed], default: [] },
    // Desde cuándo hay una importación en marcha, para que no se crucen dos
    importing: { type: Date },
    // false = libro de apoyo que no se ofrece como libro de reglas (p. ej. las tablas de nombres de la Guía de Xanathar)
    listed: { type: Boolean, default: true },
    license: {
      // "own" = creación del usuario; "srd" = SRD con CC BY 4.0; "official" = contenido protegido
      type: { type: String, enum: ["own", "srd", "official"], default: "own" },
      attribution: { type: String, default: "", maxlength: 1000 },
      sourceUrl: { type: String, default: "", maxlength: 500 },
    },
  },
  { timestamps: true },
);

BookSchema.index({ owner: 1, systemId: 1, name: 1 });
// La clave solo es única entre los libros oficiales con clave
BookSchema.index(
  { key: 1 },
  { unique: true, partialFilterExpression: { owner: null, key: { $gt: "" } } },
);

// Como en Campaign: tras una recarga en caliente se descarta el modelo de antes de un cambio de esquema
const previous = mongoose.models.Book;
if (previous && !previous.schema.path("importing")) mongoose.deleteModel("Book");

export const Book = mongoose.models.Book || mongoose.model("Book", BookSchema);