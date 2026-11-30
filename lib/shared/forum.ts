import type { UserCard } from "@/lib/shared/users";
import { cleanText } from "@/lib/utils/utils";

export const REACTIONS = [
  { emoji: "👍", label: "Me gusta" },
  { emoji: "❤️", label: "Me encanta" },
  { emoji: "😂", label: "Me divierte" },
  { emoji: "😮", label: "Me sorprende" },
  { emoji: "😢", label: "Me entristece" },
  { emoji: "🎲", label: "¡Buena tirada!" },
] as const;

// Reacciones de un mensaje: cuántas hay de cada emoji, si tú has puesto cada una y los nombres de los demás
export type ReactionState = Record<string, { count: number; mine: boolean; names: string[] }>;
export const MAX_REACTION_NAMES = 10; // nombres que se muestran al pasar el ratón; el resto, "y N más"

// "Tú, Ana y 2 más": quién ha reaccionado, para el texto que aparece al pasar el ratón
export function reactionWho(r: { count: number; mine: boolean; names: string[] }) {
  const people = [...(r.mine ? ["Tú"] : []), ...r.names];
  const rest = r.count - people.length;
  if (rest > 0) people.push(`${rest} más`);
  if (people.length <= 1) return people.join("");
  return `${people.slice(0, -1).join(", ")} y ${people[people.length - 1]}`;
}

export const LIKE = "👍";
export const REACTION_EMOJIS: string[] = REACTIONS.map((r) => r.emoji);

/** De qué trata un tema del foro (las propone la propuesta del asistente: reglas de la casa, lore, resúmenes…). */
export const FORUM_CATEGORIES = [
  { id: "discussion", label: "Conversación" },
  { id: "house-rule", label: "Regla de la casa" },
  { id: "lore", label: "Trasfondo" },
  { id: "session-summary", label: "Resumen de sesión" },
  { id: "npc", label: "PNJ" },
  { id: "location", label: "Lugar" },
] as const;
export type ForumCategory = (typeof FORUM_CATEGORIES)[number]["id"];
export const DEFAULT_CATEGORY: ForumCategory = "discussion";

/** Categoría válida (lo que no lo es, o falta en los temas antiguos, es «Conversación»). */
export const forumCategory = (v: unknown): ForumCategory =>
  FORUM_CATEGORIES.some((c) => c.id === v) ? (v as ForumCategory) : DEFAULT_CATEGORY;
export const categoryLabel = (v: unknown) => FORUM_CATEGORIES.find((c) => c.id === forumCategory(v))!.label;

export const MAX_TITLE = 120;
export const MAX_CONTENT = 10000;
export const THREADS_PER_PAGE = 15;
export const REPLIES_PER_PAGE = 30;

/** Un mensaje del hilo tal como lo pinta ForumMessage, con lo que puede hacer quien mira. */
export type ForumMessageData = {
  id: string;
  rootId: string;
  isRoot: boolean;
  number: number | null; // posición de la respuesta en el hilo (null en el mensaje principal)
  title?: string;
  content: string;
  createdAt: string;
  editedAt: string | null;
  pinned: boolean;
  /** Solo en el mensaje principal. */
  category: ForumCategory;
  /** Marcado por el DM como contenido oficial de la campaña (solo el mensaje principal). */
  canonical: boolean;
  author: UserCard | null;
  authorIsDm: boolean;
  // A quién responde (solo en respuestas dirigidas a otra respuesta). href: enlace si está en la misma página
  replyTo: { name: string; href: string | null } | null;
  reactions: ReactionState;
  canEdit: boolean;
  canDelete: boolean;
  canPin: boolean;
  /** Solo el DM y solo en el mensaje principal. */
  canCanonize: boolean;
};

// Valida un mensaje del foro (el servidor repite las comprobaciones del navegador)
export function parseForumBody(body: { title?: unknown; content?: unknown; category?: unknown }, isRoot: boolean) {
  const title = isRoot && typeof body.title === "string" ? cleanText(body.title).replace(/\s+/g, " ").trim() : "";
  const content = typeof body.content === "string" ? cleanText(body.content).trim() : "";

  const errors: Record<string, string> = {};
  if (isRoot && (title.length < 1 || title.length > MAX_TITLE)) {
    errors.title = `El título es obligatorio (máximo ${MAX_TITLE} caracteres).`;
  }
  if (!content) errors.content = "Escribe el mensaje.";
  else if (content.length > MAX_CONTENT) errors.content = `El mensaje es demasiado largo (máximo ${MAX_CONTENT} caracteres).`;

  // La categoría solo cuenta en el mensaje principal; una que no existe se queda en «Conversación»
  const category = forumCategory(isRoot ? body.category : undefined);
  return { errors, value: { title, content, category } };
}