import "server-only";
/* Publicaciones oficiales de Roll2Go (noticias y avisos). Las funciones de escritura las llama una ruta que ya ha
   comprobado que quien pide es administrador (requireAdminApi); las de lectura filtran lo que puede ver cada uno. */
import { connectDB } from "@/lib/models/mongodb";
import { CampaignImage } from "@/lib/models/CampaignImage";
import { NewsPost } from "@/lib/models/NewsPost";
import { Notification } from "@/lib/models/Notification";
import { User } from "@/lib/models/User";
import { readImage, storeImage } from "@/lib/server/campaigns/campaignInput";
import { isValidId } from "@/lib/server/ids";
import { fail, invalid, type Result } from "@/lib/server/result";
import {
  NEWS_COVER_MAX,
  NOTIFY_STALE_MS,
  canReadNews,
  newsExcerpt,
  newsNotificationText,
  notifyDecision,
  validateNews,
  type CoverFocus,
  type NewsAdminItem,
  type NewsArticleData,
  type NewsCardData,
  type NewsStatus,
  type NotifyOutcome,
} from "@/lib/shared/news";

type Doc = {
  _id: unknown;
  title: string;
  body?: string;
  summary?: string;
  coverId?: unknown;
  coverFocus?: CoverFocus;
  status: NewsStatus;
  showInNews: boolean;
  notify: boolean;
  publishedAt?: Date | null;
  notification?: { startedAt?: Date | null; sentAt?: Date | null; sent?: number } | null;
  createdAt: Date;
  updatedAt: Date;
};

const iso = (d: Date | string | null | undefined) => (d ? new Date(d).toISOString() : null);
const coverUrl = (d: Doc) => (d.coverId ? `/api/images/${d.coverId}` : null);

function toCard(d: Doc): NewsCardData {
  return {
    id: String(d._id),
    title: d.title,
    excerpt: newsExcerpt(d.body ?? "", d.summary),
    coverUrl: coverUrl(d),
    coverFocus: d.coverFocus ?? "center",
    publishedAt: iso(d.publishedAt ?? d.createdAt)!,
  };
}

function toAdmin(d: Doc): NewsAdminItem {
  return {
    id: String(d._id),
    title: d.title,
    body: d.body ?? "",
    summary: d.summary ?? "",
    coverUrl: coverUrl(d),
    coverFocus: d.coverFocus ?? "center",
    status: d.status,
    showInNews: d.showInNews,
    notify: d.notify,
    notification: {
      startedAt: iso(d.notification?.startedAt),
      sentAt: iso(d.notification?.sentAt),
      sent: d.notification?.sent ?? 0,
    },
    createdAt: iso(d.createdAt)!,
    updatedAt: iso(d.updatedAt)!,
    publishedAt: iso(d.publishedAt),
  };
}

const PUBLIC = { status: "published", showInNews: true } as const;

/** Noticias públicas, de la más reciente a la más antigua. */
export async function listPublicNews(limit = 12): Promise<NewsCardData[]> {
  try {
    await connectDB();
    const docs: Doc[] = await NewsPost.find(PUBLIC).sort({ publishedAt: -1, _id: -1 }).limit(limit).lean();
    return docs.map(toCard);
  } catch (err) {
    // El Inicio no se cae por las noticias: sin ellas, el bloque simplemente no aparece
    console.error("No se pudieron cargar las noticias:", err);
    return [];
  }
}

/** Una publicación, si quien la pide puede leerla (si no, null: la página da 404 sin revelar que existe). */
export async function getNewsArticle(id: string, viewer: { role?: string } | null): Promise<NewsArticleData | null> {
  if (!isValidId(id)) return null;
  await connectDB();
  const d: Doc | null = await NewsPost.findById(id).lean();
  if (!d || !canReadNews(d, viewer)) return null;
  return {
    ...toCard(d),
    body: d.body ?? "",
    status: d.status,
    showInNews: d.showInNews,
    date: iso(d.publishedAt ?? d.createdAt)!,
    updatedAt: iso(d.updatedAt)!,
  };
}

/** Todas las publicaciones para el panel de administración: las últimas tocadas primero. */
export async function listAdminNews(): Promise<NewsAdminItem[]> {
  await connectDB();
  const docs: Doc[] = await NewsPost.find({}).sort({ updatedAt: -1 }).limit(200).lean();
  return docs.map(toAdmin);
}

export async function getAdminNews(id: string): Promise<NewsAdminItem | null> {
  if (!isValidId(id)) return null;
  await connectDB();
  const d: Doc | null = await NewsPost.findById(id).lean();
  return d ? toAdmin(d) : null;
}

const notFound = () => fail(404, "Publicación no encontrada.");
// Limpieza que no debe tumbar la operación principal (si falla, solo queda un resto huérfano)
async function quietly(what: string, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (err) {
    console.error(what, err);
  }
}
const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

type Intent = "draft" | "publish" | "save";
const intentOf = (v: FormDataEntryValue | null): Intent => (v === "publish" ? "publish" : v === "draft" ? "draft" : "save");

export type SaveResult = Result<{ id: string; status: NewsStatus; notified?: NotifyOutcome }>;

/* Crea o actualiza una publicación con los datos del formulario (multipart). intent: «draft» guarda sin publicar,
   «publish» la publica, «save» la guarda en el estado que tenga. Si al publicar hay que avisar, se envía el aviso. */
export async function saveNews(adminId: string, id: string | null, form: FormData): Promise<SaveResult> {
  if (id !== null && !isValidId(id)) return notFound();
  await connectDB();
  const current: Doc | null = id ? await NewsPost.findById(id).lean() : null;
  if (id && !current) return notFound();

  const intent = intentOf(form.get("intent"));
  const status: NewsStatus = intent === "publish" ? "published" : intent === "draft" ? "draft" : (current?.status ?? "draft");
  const { input, errors } = validateNews(
    {
      title: text(form.get("title")),
      body: text(form.get("body")),
      summary: text(form.get("summary")),
      showInNews: text(form.get("showInNews")),
      notify: text(form.get("notify")),
      coverFocus: text(form.get("coverFocus")),
    },
    status === "published",
  );
  // Un aviso ya enviado (o en marcha) no se puede «desenviar»: el canal queda fijo
  const notifyLocked = !!(current?.notification?.sentAt || current?.notification?.startedAt);
  if (notifyLocked) input.notify = true;
  if (errors.channels && notifyLocked) delete errors.channels;

  const cover = await readImage(form.get("cover"), NEWS_COVER_MAX);
  if (cover.error) errors.cover = cover.error;
  if (Object.keys(errors).length) return invalid(errors);

  const removeCover = text(form.get("removeCover")) === "true";
  let newCoverId: unknown;
  try {
    if (cover.image) newCoverId = await storeImage(cover.image, adminId);
    const set: Record<string, unknown> = { ...input, status };
    if (status === "published" && !current?.publishedAt) set.publishedAt = new Date();
    const unset: Record<string, 1> = {};
    if (newCoverId) set.coverId = newCoverId;
    else if (removeCover) unset.coverId = 1;

    let savedId: string;
    if (current) {
      await NewsPost.updateOne({ _id: id }, { $set: set, ...(Object.keys(unset).length ? { $unset: unset } : {}) });
      savedId = id!;
      // La portada anterior ya no la usa nadie
      if ((newCoverId || removeCover) && current.coverId) {
        await quietly("No se pudo borrar la portada anterior:", () => CampaignImage.deleteOne({ _id: current.coverId }));
      }
    } else {
      const doc = await NewsPost.create({ ...set, author: adminId });
      savedId = String(doc._id);
    }

    const result: { id: string; status: NewsStatus; notified?: NotifyOutcome } = { id: savedId, status };
    if (status === "published" && input.notify) {
      const sent = await sendNewsNotification(savedId);
      if (!sent.ok) return sent;
      result.notified = sent.outcome;
    }
    return { ok: true, ...result };
  } catch (err) {
    console.error("Error al guardar la publicación:", err);
    if (newCoverId) await quietly("No se pudo borrar la portada nueva:", () => CampaignImage.deleteOne({ _id: newCoverId }));
    return fail(500, "No se pudo guardar la publicación. Inténtalo de nuevo.");
  }
}

export type StatusAction = "publish" | "archive" | "draft";

/* Cambia el estado sin tocar el contenido: publicar (y enviar el aviso si se pidió y no se ha enviado), retirarla del
   listado público (archivar) o devolverla a borrador. */
export async function setNewsStatus(id: string, action: StatusAction): Promise<SaveResult> {
  if (!isValidId(id)) return notFound();
  await connectDB();
  const current: Doc | null = await NewsPost.findById(id).lean();
  if (!current) return notFound();

  try {
    if (action === "publish") {
      const { errors } = validateNews({ ...current }, true);
      const notifyLocked = !!(current.notification?.sentAt || current.notification?.startedAt);
      if (errors.channels && notifyLocked) delete errors.channels;
      if (Object.keys(errors).length) return invalid(errors);
      await NewsPost.updateOne(
        { _id: id },
        { $set: { status: "published", ...(current.publishedAt ? {} : { publishedAt: new Date() }) } },
      );
      const result: { id: string; status: NewsStatus; notified?: NotifyOutcome } = { id, status: "published" };
      if (current.notify) {
        const sent = await sendNewsNotification(id);
        if (!sent.ok) return sent;
        result.notified = sent.outcome;
      }
      return { ok: true, ...result };
    }
    const status: NewsStatus = action === "archive" ? "archived" : "draft";
    await NewsPost.updateOne({ _id: id }, { $set: { status } });
    return { ok: true, id, status };
  } catch (err) {
    console.error("Error al cambiar el estado de la publicación:", err);
    return fail(500, "No se pudo cambiar el estado. Inténtalo de nuevo.");
  }
}

/* Envía el aviso de una publicación a los usuarios verificados, una sola vez:
   1. Se reserva el envío con una actualización atómica (solo si no se ha completado y no hay otro en marcha), así que
      dos peticiones a la vez no lo duplican.
   2. Se recorre a los usuarios en lotes de 500 y, en cada lote, se salta a quien ya la tiene (de un envío anterior
      interrumpido): reanudar no repite avisos.
   3. Al terminar se anota cuándo y a cuántos. Si falla a medias, se libera la reserva para poder reanudarlo. */
export async function sendNewsNotification(id: string): Promise<Result<{ outcome: NotifyOutcome }>> {
  if (!isValidId(id)) return notFound();
  await connectDB();
  const post: Doc | null = await NewsPost.findById(id).lean();
  if (!post) return notFound();
  const decision = notifyDecision(post);
  if (decision !== "send") return { ok: true, outcome: { skipped: decision } };

  const now = new Date();
  const claimed = await NewsPost.updateOne(
    {
      _id: id,
      status: "published",
      notify: true,
      "notification.sentAt": null,
      $or: [
        { "notification.startedAt": null },
        { "notification.startedAt": { $lt: new Date(now.getTime() - NOTIFY_STALE_MS) } },
      ],
    },
    { $set: { "notification.startedAt": now } },
  );
  if (!claimed.modifiedCount) return { ok: true, outcome: { skipped: "in-progress" } };

  const text = newsNotificationText(post.title);
  let sent = 0;
  try {
    let batch: unknown[] = [];
    const flush = async () => {
      if (!batch.length) return;
      const already = await Notification.find({ news: id, user: { $in: batch } }).select("user").lean();
      const have = new Set(already.map((n: { user: unknown }) => String(n.user)));
      const docs = batch
        .filter((u) => !have.has(String(u)))
        .map((u) => ({ user: u, type: "system", text, news: id, createdAt: now }));
      if (docs.length) await Notification.insertMany(docs, { ordered: false });
      sent += docs.length;
      batch = [];
    };
    for await (const u of User.find({ verified: true }).select("_id").sort({ _id: 1 }).lean().cursor()) {
      batch.push((u as { _id: unknown })._id);
      if (batch.length >= 500) await flush();
    }
    await flush();

    const total = await Notification.countDocuments({ news: id });
    await NewsPost.updateOne(
      { _id: id, "notification.startedAt": now },
      { $set: { "notification.sentAt": new Date(), "notification.sent": total } },
    );
    return { ok: true, outcome: { sent, total } };
  } catch (err) {
    console.error("Error al enviar el aviso de la publicación:", err);
    await quietly("No se pudo liberar la reserva del envío:", () =>
      NewsPost.updateOne({ _id: id, "notification.startedAt": now }, { $set: { "notification.startedAt": null } }),
    );
    return fail(
      500,
      `El aviso se ha quedado a medias (${sent} enviados en este intento). Pulsa «Reanudar envío»: no se repetirá a quien ya lo tiene.`,
    );
  }
}

/** Borra la publicación, su portada y las notificaciones que la anunciaban (enlazarían a una página que ya no existe). */
export async function deleteNews(id: string): Promise<Result> {
  if (!isValidId(id)) return notFound();
  try {
    await connectDB();
    const current: Doc | null = await NewsPost.findById(id).select("coverId").lean();
    if (!current) return notFound();
    await NewsPost.deleteOne({ _id: id });
    await Notification.deleteMany({ news: id });
    if (current.coverId) await CampaignImage.deleteOne({ _id: current.coverId });
    return { ok: true };
  } catch (err) {
    console.error("Error al borrar la publicación:", err);
    return fail(500, "No se pudo borrar la publicación. Inténtalo de nuevo.");
  }
}
