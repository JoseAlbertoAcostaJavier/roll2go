import mongoose, { Schema } from "mongoose";
import { COVER_FOCUS, NEWS_STATUSES } from "@/lib/shared/news";

/* Publicación oficial de Roll2Go. Tiene dos canales independientes: `showInNews` (aparece en «Noticias y
   actualizaciones», también para visitantes) y `notify` (se avisa a los usuarios con una notificación). Publicar no
   envía nada por sí solo: el aviso sale una única vez, al publicarla con `notify`, y queda anotado en `notification`. */
const NewsPostSchema = new Schema(
  {
    title: { type: String, required: true, maxlength: 120 },
    body: { type: String, default: "", maxlength: 20000 }, // BBCode
    summary: { type: String, default: "", maxlength: 200 }, // vacío: se usa un extracto del contenido
    coverId: { type: Schema.Types.ObjectId, ref: "CampaignImage" }, // misma colección que el resto de imágenes subidas
    coverFocus: { type: String, enum: [...COVER_FOCUS], default: "center" },
    author: { type: Schema.Types.ObjectId, ref: "User", required: true },
    status: { type: String, enum: [...NEWS_STATUSES], default: "draft" },
    showInNews: { type: Boolean, default: true },
    notify: { type: Boolean, default: false },
    publishedAt: { type: Date, default: null }, // la primera vez que se publicó (no cambia al editar)
    // Envío del aviso: startedAt reserva el envío (evita dos a la vez), sentAt lo cierra y sent cuenta los destinatarios
    notification: {
      startedAt: { type: Date, default: null },
      sentAt: { type: Date, default: null },
      sent: { type: Number, default: 0 },
    },
  },
  { timestamps: true },
);
// Listado público: publicadas y visibles, de la más reciente a la más antigua
NewsPostSchema.index({ status: 1, showInNews: 1, publishedAt: -1 });

export const NewsPost = mongoose.models.NewsPost || mongoose.model("NewsPost", NewsPostSchema);
