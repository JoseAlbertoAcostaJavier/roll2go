import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { Campaign } from "@/lib/models/Campaign";
import { CampaignLogEntry } from "@/lib/models/CampaignLogEntry";
import { Character } from "@/lib/models/Character";
import { ForumPost } from "@/lib/models/ForumPost";
import { HomebrewEntry } from "@/lib/models/HomebrewEntry";
import { bbcodeToText } from "@/lib/utils/bbcode";
import { pickRelevant } from "@/lib/utils/relevance";
import { booksByIds, coreBookIds, sharedBooksOf } from "@/lib/server/catalog/books";
import { categoryLabel } from "@/lib/shared/forum";

/* Contexto de una campaña para el Asistente de Rol (fase 3 del asistente contextual).

   Los permisos se aplican en las consultas, antes de que nada llegue al modelo:
   - solo miembros; el rol (DM o jugador) sale de la campaña, nunca del cliente;
   - notas privadas del DM y homebrew «solo DM»: solo al DM;
   - diario: las entradas públicas y las privadas propias; el DM, todas (como en la página del diario);
   - foro: todos los hilos (en Roll2Go todo miembro los ve);
   - grupo: personajes aprobados; los pendientes, solo para el DM.
   Cada pieza lleva su procedencia (`autor="dm|jugador"`, `visibilidad`, fecha) para que el modelo distinga hechos
   documentados de teorías. Lo que más se parece a la pregunta entra primero; cada parte tiene su tope y el total no
   pasa de MAX_CONTEXT_CHARS (unos 4.000 tokens; el modelo local trabaja con 16.384). */

const MAX_CONTEXT_CHARS = 14000;
const BUDGET = { dmNotes: 2500, homebrew: 3500, log: 4000, forum: 2500, party: 800 } as const;
const MAX_ITEM_CHARS = 1200;
const LOG_LIMIT = 60;
const FORUM_THREADS = 30;
const FORUM_REPLIES = 120;

// Quita < y > para que un texto escrito por un usuario no pueda "cerrar" las etiquetas del contexto
const clean = (s: unknown) =>
  String(s ?? "")
    .replace(/[<>"]/g, "")
    .trim();
const shorten = (s: string, max = MAX_ITEM_CHARS) => (s.length > max ? `${s.slice(0, max)}…` : s);
const day = (d: unknown) => (d instanceof Date ? d.toISOString().slice(0, 10) : "");

type LogDoc = {
  _id: unknown; author: unknown; title: string; content: string; visibility: "public" | "private";
  kind?: "session" | "note"; sessionNumber?: number; playedAt?: Date; createdAt?: Date;
};
type ForumDoc = {
  _id: unknown; author: unknown; parent: unknown; title?: string; content: string; pinned?: boolean; createdAt?: Date;
  category?: string; isCanonical?: boolean;
};

/** Filtro del homebrew que ve un jugador: el de todos y el de los miembros elegidos si está entre ellos. */
export const homebrewVisibleTo = (user: mongoose.Types.ObjectId) => ({
  $or: [{ visibility: "players" }, { visibility: "selected", visibleTo: user }],
});
type CharacterDoc = {
  name: string; owner: unknown; campaignStatus?: string;
  sheet?: { version?: number; classes?: { name: string; level: number }[]; classesSummary?: { class: { name: string }; level: number }[] };
};

/** Clases y nivel de un personaje para la lista del grupo («Guerrero 3 / Pícaro 1»). */
function classLine(sheet: CharacterDoc["sheet"]): string {
  const list = sheet?.version === 2
    ? (sheet.classesSummary ?? []).map((c) => `${c.class.name} ${c.level}`)
    : (sheet?.classes ?? []).map((c) => `${c.name} ${c.level}`);
  return list.map(clean).join(" / ");
}

/**
 * Contexto de la campaña si `userId` es miembro (null si no lo es o no existe). `question` (la pregunta y la anterior)
 * decide qué entradas del diario, del foro y del homebrew entran cuando no caben todas.
 */
export async function loadCampaignContext(userId: string, campaignId: string, question = "") {
  if (!mongoose.isValidObjectId(campaignId) || !mongoose.isValidObjectId(userId)) return null;
  await connectDB();

  // Solo se carga si el usuario es miembro: lo decide el servidor, nunca el navegador
  const campaign = await Campaign.findOne({ _id: campaignId, members: userId }).lean();
  if (!campaign) return null;

  const isDm = String(campaign.owner) === userId;
  const ownerId = String(campaign.owner);
  const role = (author: unknown) => (String(author) === ownerId ? "dm" : "jugador");
  const me = new mongoose.Types.ObjectId(userId);

  const [homebrew, log, threads, characters, dm] = await Promise.all([
    HomebrewEntry.find({
      campaign: campaign._id,
      // Los jugadores no reciben las entradas del DJ; las de miembros elegidos, solo si está entre ellos
      ...(isDm ? {} : homebrewVisibleTo(me)),
    })
      .sort({ kind: 1, name: 1 })
      .limit(200)
      .lean<{ kind: string; name: string; content: string; visibility: string }[]>(),
    // Diario: públicas y privadas propias; el DM, todas
    CampaignLogEntry.find({
      campaign: campaign._id,
      ...(isDm ? {} : { $or: [{ visibility: "public" }, { author: me }] }),
    })
      .sort({ createdAt: -1 })
      .limit(LOG_LIMIT)
      .lean<LogDoc[]>(),
    // Los temas oficiales primero: son canon de la campaña
    ForumPost.find({ campaign: campaign._id, parent: null })
      .sort({ isCanonical: -1, pinned: -1, lastActivityAt: -1 })
      .limit(FORUM_THREADS)
      .lean<ForumDoc[]>(),
    Character.find({
      campaign: campaign._id,
      // Las solicitudes pendientes solo las ve el DM
      ...(isDm ? {} : { campaignStatus: { $ne: "pending" } }),
    })
      .select("name owner campaignStatus sheet.version sheet.classes.name sheet.classes.level sheet.classesSummary")
      .limit(30)
      .lean<CharacterDoc[]>(),
    // Las notas privadas solo se cargan (y solo se envían al modelo) si pregunta el DM
    isDm ? Campaign.findById(campaign._id).select("+privateNotes").lean<{ privateNotes?: string }>() : null,
  ]);
  const replies = threads.length
    ? await ForumPost.find({ parent: { $in: threads.map((t) => t._id) } })
      .sort({ createdAt: -1 })
      .limit(FORUM_REPLIES)
      .lean<ForumDoc[]>()
    : [];

  const parts: string[] = [];
  if (campaign.shortDescription) parts.push(`<resumen>\n${clean(campaign.shortDescription)}\n</resumen>`);
  if (campaign.restrictBooks) {
    const names = (await booksByIds([...new Set([...(campaign.allowedBooks as string[]), ...(await coreBookIds())])]))
      .filter((b) => b.systemId === campaign.systemId)
      .map((b) => b.name);
    parts.push(`<libros_permitidos>\n${names.join(", ")}\n</libros_permitidos>`);
  }
  const shared = campaign.sharedBooks?.length ? await sharedBooksOf(campaign) : [];
  if (shared.length) parts.push(`<libros_del_director>\n${shared.map((b) => b.name).join(", ")}\n</libros_del_director>`);
  if (dm?.privateNotes) {
    parts.push(`<notas_del_dm>\n${shorten(clean(dm.privateNotes), BUDGET.dmNotes)}\n</notas_del_dm>`);
  }

  // Homebrew aprobado por el DM (lo crea él): reglas de la casa y contenido propio
  const brew = pickRelevant(
    homebrew.map((e) => `[${clean(e.kind)}${e.visibility === "dm" ? ", solo DM" : e.visibility === "selected" ? ", solo algunos miembros" : ""}] ${clean(e.name)}: ${shorten(clean(e.content))}`),
    (t) => t,
    question,
    BUDGET.homebrew,
  );
  if (brew.length) parts.push(`<homebrew autor="dm">\n${brew.join("\n")}\n</homebrew>`);

  // Diario: los dos resúmenes de sesión más recientes siempre; el resto, por pertinencia
  const logItems = log.map((e) => {
    const attrs = [
      `tipo="${e.kind === "session" ? "resumen de sesión" : "nota"}"`,
      `autor="${role(e.author)}"`,
      `visibilidad="${e.visibility === "public" ? "pública" : "privada"}"`,
      ...(e.sessionNumber !== undefined && e.sessionNumber !== null ? [`sesion="${e.sessionNumber}"`] : []),
      `fecha="${day(e.playedAt ?? e.createdAt)}"`,
    ];
    return `<entrada ${attrs.join(" ")}>\n${clean(e.title)}: ${shorten(clean(bbcodeToText(e.content)))}\n</entrada>`;
  });
  const latest = log.flatMap((e, i) => (e.kind === "session" ? [i] : [])).slice(0, 2);
  const ordered = [...latest.map((i) => logItems[i]), ...logItems.filter((_, i) => !latest.includes(i))];
  const logPicked = pickRelevant(ordered, (t) => t, question, BUDGET.log, latest.length);
  if (logPicked.length) parts.push(`<diario>\n${logPicked.join("\n")}\n</diario>`);

  // Foro: cada hilo con su primer mensaje y sus respuestas más recientes; por pertinencia
  const threadItems = threads.map((t) => {
    const own = replies.filter((r) => String(r.parent) === String(t._id)).slice(0, 5).reverse();
    const lines = [
      `${clean(t.title) || "Sin título"} (autor=${role(t.author)}, tipo=${categoryLabel(t.category).toLowerCase()}, oficial=${t.isCanonical ? "sí" : "no"}${t.pinned ? ", fijado" : ""}, ${day(t.createdAt)}): ${shorten(clean(bbcodeToText(t.content)), 500)}`,
      ...own.map((r) => `- respuesta (autor=${role(r.author)}): ${shorten(clean(bbcodeToText(r.content)), 300)}`),
    ];
    return `<hilo>\n${lines.join("\n")}\n</hilo>`;
  });
  const forum = pickRelevant(threadItems, (t) => t, question, BUDGET.forum);
  if (forum.length) parts.push(`<foro>\n${forum.join("\n")}\n</foro>`);

  // Grupo: personajes de la campaña (nombre, clases y nivel)
  const party = characters
    .map((c) => `- ${clean(c.name)}${classLine(c.sheet) ? `: ${classLine(c.sheet)}` : ""}${c.campaignStatus === "pending" ? " (pendiente de aprobación)" : ""}${String(c.owner) === userId ? " (tuyo)" : ""}`)
    .join("\n");
  if (party) parts.push(`<grupo>\n${shorten(party, BUDGET.party)}\n</grupo>`);

  // La descripción va al final porque es lo más largo: si hay que recortar, se recorta ella
  const lore = bbcodeToText(campaign.description ?? "");
  if (lore) parts.push(`<trasfondo autor="dm">\n${clean(lore)}\n</trasfondo>`);

  let body = parts.join("\n");
  if (body.length > MAX_CONTEXT_CHARS) body = body.slice(0, MAX_CONTEXT_CHARS) + "\n[...contexto recortado]";

  return {
    systemId: campaign.systemId as string,
    isDm,
    context: `<campana nombre="${clean(campaign.name)}">\n${body}\n</campana>`,
  };
}
