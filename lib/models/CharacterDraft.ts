import mongoose, { Schema } from "mongoose";

/* Borrador de un personaje a medio crear, guardado en la cuenta (con «Guardar borrador» o al salir del creador) para
   seguirlo en otro momento o en otro dispositivo. Un usuario puede tener varios, también del mismo sistema y campaña.
   `data` es el formulario del creador tal cual (JSON); el creador lo comprueba campo a campo al recuperarlo, así que aquí
   no se interpreta. */
const CharacterDraftSchema = new Schema(
  {
    owner: { type: Schema.Types.ObjectId, ref: "User", required: true },
    systemId: { type: String, required: true },
    // Campaña desde la que se crea (null = personaje independiente)
    campaign: { type: Schema.Types.ObjectId, ref: "Campaign", default: null },
    // Libros elegidos al empezar (ids de `Book`), para volver al creador con las mismas reglas
    books: { type: [String], default: [] },
    data: { type: String, required: true, maxlength: 200000 },
    // Para la tarjeta de «Mis personajes»
    name: { type: String, default: "", maxlength: 80 },
    line: { type: String, default: "", maxlength: 200 }, // «Especie · Clase · Trasfondo»
    classIcon: { type: String, default: "", maxlength: 60 },
    stepsDone: { type: Number, default: 0, min: 0, max: 20 },
    stepsTotal: { type: Number, default: 0, min: 0, max: 20 },
  },
  { timestamps: true },
);
// (la primera versión tenía un índice único por usuario, sistema y campaña: se quita de la base de datos con
// `npm run drop:draft-index -- --apply`)
CharacterDraftSchema.index({ owner: 1, updatedAt: -1 });

export const CharacterDraft =
  mongoose.models.CharacterDraft || mongoose.model("CharacterDraft", CharacterDraftSchema);
