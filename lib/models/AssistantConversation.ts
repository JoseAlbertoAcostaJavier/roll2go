import mongoose, { Schema } from "mongoose";

/* Conversación del Asistente de Rol de un usuario en un contexto (fase 6 del asistente contextual).

   `key` la calcula el servidor a partir del contexto ya autorizado («general:dnd-2024», «character:<id>»,
   «character:<id>:teorico», «creation:dnd-2024:<campaña>», «creation:dnd-2024:<campaña>:<borrador>», «campaign:<id>»): nunca la manda el navegador. Al leer se
   vuelve a autorizar el contexto: si el usuario pierde el acceso (expulsado de la campaña, personaje ajeno), no recibe
   el historial aunque siga guardado.

   Retención: se borra sola `RETENTION_DAYS` días después del último mensaje (índice TTL sobre `expiresAt`).

   Sin colección ni índices automáticos (`autoCreate: false`, `autoIndex: false`): se crean con
   `npm run assistant:indexes -- --apply`, para no escribir en Atlas al cargar el modelo. */

export const ASSISTANT_RETENTION_DAYS = 30;
/** Mensajes que se guardan por conversación (los más recientes). */
export const ASSISTANT_MAX_MESSAGES = 40;

const RefSchema = new Schema(
  { name: String, kind: String, book: String, key: String, href: { type: String, default: null } },
  { _id: false },
);

const MessageSchema = new Schema(
  {
    role: { type: String, enum: ["user", "model"], required: true },
    text: { type: String, required: true, maxlength: 6000 },
    refs: { type: [RefSchema], default: undefined },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const AssistantConversationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: "User", required: true },
    key: { type: String, required: true, maxlength: 120 },
    mode: { type: String, enum: ["general", "character", "campaign"], required: true },
    systemId: { type: String, required: true },
    character: { type: Schema.Types.ObjectId, ref: "Character" },
    campaign: { type: Schema.Types.ObjectId, ref: "Campaign" },
    // Borrador del creador al que pertenece (clave «creation:<sistema>:<campaña>:<borrador>»), para titularla en el listado
    draft: { type: Schema.Types.ObjectId, ref: "CharacterDraft" },
    messages: { type: [MessageSchema], default: [] },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true, autoIndex: false, autoCreate: false },
);

// Una conversación por usuario y contexto
AssistantConversationSchema.index({ user: 1, key: 1 }, { unique: true });
// Se borra sola al caducar
AssistantConversationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// Borrar el historial de una campaña o de un personaje al borrarlos
AssistantConversationSchema.index({ campaign: 1 }, { sparse: true });
AssistantConversationSchema.index({ character: 1 }, { sparse: true });

export const AssistantConversation =
  mongoose.models.AssistantConversation || mongoose.model("AssistantConversation", AssistantConversationSchema);
