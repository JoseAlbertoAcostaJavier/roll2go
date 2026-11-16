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
  },
  { timestamps: true },
);
// Listado de una campaña, de la más nueva a la más antigua
CampaignLogEntrySchema.index({ campaign: 1, createdAt: -1 });

// En desarrollo, la recarga en caliente conserva el modelo ya compilado: si es de antes de un cambio de esquema
// (le falta `kind`), se descarta para que los campos nuevos no se pierdan al guardar
const previous = mongoose.models.CampaignLogEntry;
if (previous && !previous.schema.path("kind")) mongoose.deleteModel("CampaignLogEntry");

export const CampaignLogEntry =
  mongoose.models.CampaignLogEntry || mongoose.model("CampaignLogEntry", CampaignLogEntrySchema);
