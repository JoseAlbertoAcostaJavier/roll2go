import mongoose, { Schema } from "mongoose";

/* Valoración 👍/👎 de una respuesta del Asistente de Rol (auditoría UI/UX 30-11, ASIS-03). Guarda la pregunta y la
   respuesta tal como se vieron (recortadas), la clave de la conversación y, si la hay, un motivo corto: sirve para
   revisar respuestas erróneas y alimentar el banco de preguntas. Una valoración por usuario y respuesta: si cambia de
   opinión se sustituye. Se borra con la cuenta (ver deleteAllFeedback). */
const AssistantFeedbackSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    key: { type: String, required: true, maxlength: 120 },
    // Huella de la respuesta (pregunta + respuesta) para no duplicar valoraciones de la misma
    hash: { type: String, required: true, maxlength: 64 },
    rating: { type: String, enum: ["up", "down"], required: true },
    question: { type: String, default: "", maxlength: 1000 },
    answer: { type: String, default: "", maxlength: 6000 },
    reason: { type: String, default: "", maxlength: 300 },
  },
  { timestamps: true },
);
AssistantFeedbackSchema.index({ user: 1, hash: 1 }, { unique: true });
AssistantFeedbackSchema.index({ rating: 1, createdAt: -1 });

export const AssistantFeedback =
  mongoose.models.AssistantFeedback || mongoose.model("AssistantFeedback", AssistantFeedbackSchema);
