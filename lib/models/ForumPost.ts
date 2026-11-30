import mongoose, { Schema } from "mongoose";

const ForumPostSchema = new Schema(
  {
    campaign: { type: Schema.Types.ObjectId, ref: "Campaign", required: true },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    // null = mensaje principal. Si es una respuesta, id del mensaje principal (el hilo).
    parent: { type: Schema.Types.ObjectId, ref: "ForumPost", default: null },
    // A qué respuesta concreta contesta (opcional, solo en respuestas)
    replyTo: { type: Schema.Types.ObjectId, ref: "ForumPost" },
    title: { type: String, trim: true, maxlength: 120, default: "" }, // solo en mensajes principales
    content: { type: String, required: true, maxlength: 10000 }, // BBCode
    pinned: { type: Boolean, default: false }, // solo en mensajes principales
    // Solo en mensajes principales: de qué trata (lib/shared/forum.ts, FORUM_CATEGORIES). Los temas anteriores a este
    // campo no lo tienen y se leen como «discussion».
    category: {
      type: String,
      enum: ["discussion", "house-rule", "lore", "session-summary", "npc", "location"],
      default: "discussion",
    },
    // Contenido oficial de la campaña: lo marca el DM (solo en mensajes principales). Si el autor edita el mensaje
    // después, deja de serlo hasta que el DM lo apruebe otra vez.
    isCanonical: { type: Boolean, default: false },
    approvedBy: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    lastActivityAt: { type: Date, default: Date.now }, // solo en mensajes principales: se actualiza con cada respuesta
    editedAt: { type: Date },
  },
  { timestamps: true },
);
// Listado de hilos de una campaña: fijados primero y después por última actividad
ForumPostSchema.index({ campaign: 1, parent: 1, pinned: -1, lastActivityAt: -1 });
// Respuestas de un hilo, en orden
ForumPostSchema.index({ parent: 1, createdAt: 1 });
ForumPostSchema.index({ author: 1 });

export const ForumPost = mongoose.models.ForumPost || mongoose.model("ForumPost", ForumPostSchema);