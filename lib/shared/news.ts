// Noticias y avisos oficiales de Roll2Go: reglas puras (sin base de datos) que comparten el servidor y el navegador.
import { bbcodeToText } from "@/lib/utils/bbcode";

export const NEWS_TITLE_MAX = 120;
export const NEWS_SUMMARY_MAX = 200;
export const NEWS_BODY_MAX = 20000;
/** Portada: hasta 3 MB, PNG, JPG o WebP (se comprueba por sus bytes en el servidor). */
export const NEWS_COVER_MAX = 3 * 1024 * 1024;
/** Un envío que lleva más de este tiempo «en curso» se da por interrumpido y se puede reanudar. */
export const NOTIFY_STALE_MS = 10 * 60 * 1000;

export const NEWS_STATUSES = ["draft", "published", "archived"] as const;
export type NewsStatus = (typeof NEWS_STATUSES)[number];
export const NEWS_STATUS_LABEL: Record<NewsStatus, string> = {
  draft: "Borrador",
  published: "Publicada",
  archived: "Archivada",
};

/** Encuadre vertical de la portada dentro de la tarjeta (object-position). */
export const COVER_FOCUS = ["top", "center", "bottom"] as const;
export type CoverFocus = (typeof COVER_FOCUS)[number];
export const COVER_FOCUS_LABEL: Record<CoverFocus, string> = { top: "Arriba", center: "Centro", bottom: "Abajo" };
export const coverFocusClass: Record<CoverFocus, string> = {
  top: "object-top",
  center: "object-center",
  bottom: "object-bottom",
};

/** Estado del aviso por notificación de una publicación. */
export type NotificationLog = {
  startedAt?: Date | string | null;
  sentAt?: Date | string | null;
  sent?: number;
};

type PostState = {
  status: NewsStatus;
  showInNews: boolean;
  notify: boolean;
  notification?: NotificationLog | null;
};

/* Extracto para la tarjeta: el resumen escrito si lo hay; si no, el contenido sin etiquetas ni imágenes o vídeos, en
   una sola línea y cortado por una palabra entera. */
export function newsExcerpt(body: string, summary: string | null | undefined, max = NEWS_SUMMARY_MAX): string {
  const own = (summary ?? "").replace(/\s+/g, " ").trim();
  if (own) return own.length > max ? cut(own, max) : own;
  const plain = bbcodeToText(body)
    .replace(/^\s*-\s+/gm, "") // viñetas de las listas
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > max ? cut(plain, max) : plain;
}

function cut(text: string, max: number) {
  const slice = text.slice(0, max - 1);
  const space = slice.lastIndexOf(" ");
  // Si la última palabra es muy larga, se corta a mitad antes que dejar el extracto casi vacío
  const base = space > max * 0.6 ? slice.slice(0, space) : slice;
  return `${base.replace(/[\s,.;:]+$/, "")}…`;
}

/** Solo los administradores crean, editan, publican o borran publicaciones. */
export const canWriteNews = (viewer: { role?: string } | null | undefined) => viewer?.role === "admin";

/** Aparece en «Noticias y actualizaciones» (también para visitantes). */
export const isPublicNews = (post: Pick<PostState, "status" | "showInNews">) =>
  post.status === "published" && post.showInNews;

/* Quién puede leer la página de una publicación: los administradores, todas (incluidas las vistas previas de los
   borradores); los demás, las públicas; y, con sesión, también los avisos publicados que solo se enviaron como
   notificación (la notificación enlaza a su página). */
export function canReadNews(
  post: Pick<PostState, "status" | "showInNews" | "notify">,
  viewer: { role?: string } | null | undefined,
): boolean {
  if (canWriteNews(viewer)) return true;
  if (post.status !== "published") return false;
  return post.showInNews || (!!viewer && post.notify);
}

export type NotifyDecision = "send" | "not-requested" | "not-published" | "already-sent" | "in-progress";

/* ¿Hay que enviar ahora el aviso de esta publicación? Solo al estar publicada, si se pidió y nunca se completó. Un envío
   interrumpido (empezado hace más de NOTIFY_STALE_MS sin terminar) se puede reanudar; el que está en marcha, no. */
export function notifyDecision(post: PostState, now: Date = new Date()): NotifyDecision {
  if (!post.notify) return "not-requested";
  if (post.status !== "published") return "not-published";
  const log = post.notification;
  if (log?.sentAt) return "already-sent";
  if (log?.startedAt && now.getTime() - new Date(log.startedAt).getTime() < NOTIFY_STALE_MS) return "in-progress";
  return "send";
}

/** Texto de la notificación de una publicación (cabe en los 500 caracteres de la notificación). */
export const newsNotificationText = (title: string) => `Nueva publicación de Roll2Go: ${title}`.slice(0, 500);

export type NewsInput = {
  title: string;
  body: string;
  summary: string;
  showInNews: boolean;
  notify: boolean;
  coverFocus: CoverFocus;
};
export type NewsErrors = Partial<Record<"title" | "body" | "summary" | "channels" | "cover", string>>;

const clean = (s: unknown) => (typeof s === "string" ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "") : "");

/* Normaliza y valida los campos. `publishing`: se va a publicar (un borrador puede quedarse sin contenido ni canal). */
export function validateNews(
  raw: { title?: unknown; body?: unknown; summary?: unknown; showInNews?: unknown; notify?: unknown; coverFocus?: unknown },
  publishing: boolean,
): { input: NewsInput; errors: NewsErrors } {
  const input: NewsInput = {
    title: clean(raw.title).replace(/\s+/g, " ").trim(),
    body: clean(raw.body).replace(/\r\n/g, "\n").trim(),
    summary: clean(raw.summary).replace(/\s+/g, " ").trim(),
    showInNews: raw.showInNews === true || raw.showInNews === "true",
    notify: raw.notify === true || raw.notify === "true",
    coverFocus: (COVER_FOCUS as readonly unknown[]).includes(raw.coverFocus) ? (raw.coverFocus as CoverFocus) : "center",
  };
  const errors: NewsErrors = {};
  if (!input.title) errors.title = "Escribe el título de la publicación.";
  else if (input.title.length > NEWS_TITLE_MAX) errors.title = `El título no puede pasar de ${NEWS_TITLE_MAX} caracteres.`;
  if (input.summary.length > NEWS_SUMMARY_MAX) errors.summary = `El resumen no puede pasar de ${NEWS_SUMMARY_MAX} caracteres.`;
  if (input.body.length > NEWS_BODY_MAX) errors.body = `El contenido no puede pasar de ${NEWS_BODY_MAX} caracteres.`;
  if (publishing) {
    if (!input.body) errors.body = "Escribe el contenido antes de publicar.";
    if (!input.showInNews && !input.notify)
      errors.channels = "Elige al menos un canal: mostrarla en Noticias o enviar la notificación.";
  }
  return { input, errors };
}

/** Tarjeta de una noticia pública (carrusel y listado). */
export type NewsCardData = {
  id: string;
  title: string;
  excerpt: string;
  coverUrl: string | null;
  coverFocus: CoverFocus;
  publishedAt: string;
};

/** Página de una publicación. */
export type NewsArticleData = NewsCardData & {
  body: string;
  status: NewsStatus;
  showInNews: boolean;
  /** Fecha de publicación, o de creación en un borrador (vista previa). */
  date: string;
  updatedAt: string;
};

/** Fila del listado de administración y valores de partida del editor. */
export type NewsAdminItem = {
  id: string;
  title: string;
  body: string;
  summary: string;
  coverUrl: string | null;
  coverFocus: CoverFocus;
  status: NewsStatus;
  showInNews: boolean;
  notify: boolean;
  notification: { startedAt: string | null; sentAt: string | null; sent: number };
  createdAt: string;
  updatedAt: string;
  publishedAt: string | null;
};

/** Resultado del envío del aviso: cuántos se enviaron, o por qué no se envió. */
export type NotifyOutcome = { sent: number; total: number } | { skipped: string };
