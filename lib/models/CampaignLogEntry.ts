import mongoose, { Schema } from "mongoose";

const CampaignLogEntrySchema = new Schema(
  {
    campaign: { type: Schema.Types.ObjectId, ref: "Campaign", required: true },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    content: { type: String, required: true, maxlength: 50000 }, // BBCode
    // "public": la ven todos los participantes. "private": solo su autor y el DM
    visibility: {
      type: String,
      enum: ["public", "private"],
      default: "private",
    },
    // "session": resumen de una sesión jugada (se destaca en el resumen de la campaña). Las antiguas no lo tienen: "note".
    kind: { type: String, enum: ["session", "note"], default: "note" },
    sessionNumber: { type: Number, min: 0, max: 9999 },
    playedAt: { type: Date }, // día en que se jugó la sesión
    // Solo en las notas: el resumen de sesión al que se refieren (opcional). Si esa sesión se borra, se quita.
    relatedSession: { type: Schema.Types.ObjectId, ref: "CampaignLogEntry" },
  },
  { timestamps: true },
);
// Listado de una campaña, de la más nueva a la más antigua
CampaignLogEntrySchema.index({ campaign: 1, createdAt: -1 });
// Notas de una sesión concreta
CampaignLogEntrySchema.index({ campaign: 1, relatedSession: 1 });

// En desarrollo, la recarga en caliente conserva el modelo ya compilado: si es de antes de un cambio de esquema
// (le falta `relatedSession`), se descarta para que los campos nuevos no se pierdan al guardar
const previous = mongoose.models.CampaignLogEntry;
if (previous && !previous.schema.path("relatedSession")) mongoose.deleteModel("CampaignLogEntry");

export const CampaignLogEntry =
  mongoose.models.CampaignLogEntry || mongoose.model("CampaignLogEntry", CampaignLogEntrySchema);
