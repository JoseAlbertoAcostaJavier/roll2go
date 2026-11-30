import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { AssistantConversation, ASSISTANT_MAX_MESSAGES, ASSISTANT_RETENTION_DAYS } from "@/lib/models/AssistantConversation";
import { Campaign } from "@/lib/models/Campaign";
import { Character } from "@/lib/models/Character";
import { CharacterDraft } from "@/lib/models/CharacterDraft";
import { system as rpgSystems } from "@/lib/utils/systems";
import type { AssistantRequestContext } from "@/lib/shared/assistant";
import type { ChatRef } from "@/lib/shared/references";
import type { ConversationRow } from "@/lib/shared/assistantPanel";
import type { ResolvedAssistantContext } from "@/lib/server/chat/assistantContext";

/* Historial persistente del Asistente de Rol (fase 6). Siempre a partir de un contexto ya resuelto y autorizado por
   `resolveAssistantContext`: quien llama vuelve a autorizar en cada lectura, escritura o borrado. */

export type StoredMessage = { role: "user" | "model"; text: string; refs?: ChatRef[] };

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_TEXT = 6000;

/**
 * Clave de la conversación, calculada en el servidor: un personaje (o campaña) y una adaptación por conversación, como
 * en el panel. El modo general, una por sistema.
 */
export function historyKey(req: AssistantRequestContext, ctx: ResolvedAssistantContext): string {
  if (ctx.mode === "general") return `general:${ctx.systemId}`;
  if (ctx.mode === "campaign") return `campaign:${ctx.campaignId}`;
  const theoretical = ctx.character?.campaignOff ? ":teorico" : "";
  if (ctx.character?.id) return `character:${ctx.character.id}${theoretical}`;
  return `${creationKey(ctx.systemId, req.campaignId, req.draftId)}${theoretical}`;
}

/** Clave del creador: una por borrador guardado; sin borrador todavía, una por sistema y campaña. */
export function creationKey(systemId: string, campaignId?: string | null, draftId?: string | null): string {
  return `creation:${systemId}:${campaignId ?? ""}${draftId ? `:${draftId}` : ""}`;
}

const isHexId = (id: unknown): id is string => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);

/**
 * Al guardar un borrador por primera vez, la conversación que se tenía en el creador sin borrador pasa a ser la suya.
 * No falla nunca: si no hay conversación o ya existe la del borrador, no hace nada.
 */
export async function adoptCreationConversation(userId: string, systemId: string, campaignId: string | null, draftId: string): Promise<void> {
  if (!mongoose.isValidObjectId(userId) || !isHexId(draftId)) return;
  try {
    await connectDB();
    for (const suffix of ["", ":teorico"]) {
      const from = `${creationKey(systemId, campaignId)}${suffix}`;
      const to = `${creationKey(systemId, campaignId, draftId)}${suffix}`;
      if (await AssistantConversation.exists({ user: oid(userId), key: to })) continue;
      await AssistantConversation.updateOne({ user: oid(userId), key: from }, { $set: { key: to, draft: oid(draftId) } });
    }
  } catch (err) {
    console.warn("[asistente] no se pudo asociar la conversación al borrador", err);
  }
}

/** Al crear el personaje desde un borrador, su conversación del creador pasa a ser la del personaje. No falla nunca. */
export async function moveDraftConversationToCharacter(userId: string, draftId: unknown, characterId: string): Promise<void> {
  if (!mongoose.isValidObjectId(userId) || !isHexId(draftId) || !isHexId(characterId)) return;
  try {
    await connectDB();
    const docs = await AssistantConversation.find({ user: oid(userId), key: { $regex: `^creation:[^:]*:[^:]*:${draftId}(:teorico)?$` } })
      .select("key")
      .lean<{ _id: unknown; key: string }[]>();
    for (const d of docs) {
      const to = `character:${characterId}${d.key.endsWith(":teorico") ? ":teorico" : ""}`;
      if (await AssistantConversation.exists({ user: oid(userId), key: to })) continue;
      await AssistantConversation.updateOne({ _id: d._id }, { $set: { key: to, character: oid(characterId) }, $unset: { draft: 1 } });
    }
  } catch (err) {
    console.warn("[asistente] no se pudo pasar la conversación del borrador al personaje", err);
  }
}

const oid = (id?: string) => (id && mongoose.isValidObjectId(id) ? new mongoose.Types.ObjectId(id) : undefined);

/** Guarda la pregunta y la respuesta al final de la conversación (y alarga su caducidad). */
export async function saveTurn(
  userId: string,
  req: AssistantRequestContext,
  ctx: ResolvedAssistantContext,
  question: string,
  reply: { text: string; refs: ChatRef[] },
): Promise<void> {
  await connectDB();
  const now = new Date();
  const messages: StoredMessage[] = [
    { role: "user", text: question.slice(0, MAX_TEXT) },
    { role: "model", text: reply.text.slice(0, MAX_TEXT), ...(reply.refs.length ? { refs: reply.refs } : {}) },
  ];
  const campaign = ctx.mode === "campaign" ? ctx.campaignId : ctx.mode === "character" ? req.campaignId ?? ctx.campaignId : undefined;
  await AssistantConversation.updateOne(
    { user: oid(userId), key: historyKey(req, ctx) },
    {
      $push: { messages: { $each: messages.map((m) => ({ ...m, at: now })), $slice: -ASSISTANT_MAX_MESSAGES } },
      $set: { expiresAt: new Date(now.getTime() + ASSISTANT_RETENTION_DAYS * DAY_MS), systemId: ctx.systemId },
      $setOnInsert: {
        mode: ctx.mode,
        ...(oid(ctx.character?.id) ? { character: oid(ctx.character?.id) } : {}),
        ...(oid(campaign) ? { campaign: oid(campaign) } : {}),
        ...(!ctx.character?.id && oid(req.draftId) ? { draft: oid(req.draftId) } : {}),
      },
    },
    { upsert: true },
  );
}

/** Mensajes guardados de la conversación de ese contexto (vacío si no hay o ya caducó). */
export async function loadHistory(userId: string, req: AssistantRequestContext, ctx: ResolvedAssistantContext): Promise<StoredMessage[]> {
  await connectDB();
  const doc = await AssistantConversation.findOne({ user: oid(userId), key: historyKey(req, ctx), expiresAt: { $gt: new Date() } })
    .select("messages")
    .lean<{ messages?: StoredMessage[] }>();
  return (doc?.messages ?? []).map((m) => ({ role: m.role, text: m.text, ...(m.refs?.length ? { refs: m.refs } : {}) }));
}

/** Borra la conversación de ese contexto. */
export async function deleteHistory(userId: string, req: AssistantRequestContext, ctx: ResolvedAssistantContext): Promise<void> {
  await connectDB();
  await AssistantConversation.deleteOne({ user: oid(userId), key: historyKey(req, ctx) });
}

/** Borra todo el historial de un usuario (al borrar la cuenta). */
export async function deleteAllHistory(userId: string): Promise<void> {
  if (!mongoose.isValidObjectId(userId)) return;
  await connectDB();
  await AssistantConversation.deleteMany({ user: oid(userId) });
}

/** Conversación del listado (panel y Ajustes). */
export type ConversationSummary = ConversationRow;

type ConvDoc = { key: string; mode: string; systemId: string; character?: unknown; campaign?: unknown; draft?: unknown; messages?: unknown[]; updatedAt?: Date };
type CharDoc = {
  _id: unknown; name: string; owner: unknown; campaign?: unknown; campaignStatus?: string;
  sheet?: { classes?: { name: string; level: number }[]; classesSummary?: { class: { name: string }; level: number }[] };
};

/**
 * Conversaciones guardadas del usuario, de la más reciente a la más antigua. Se vuelve a autorizar al listar: las de un
 * personaje o una campaña a los que ya no tiene acceso no salen (ni su nombre). Siguen guardadas hasta que caducan.
 */
export async function listConversations(userId: string): Promise<ConversationSummary[]> {
  if (!mongoose.isValidObjectId(userId)) return [];
  await connectDB();

  const docs = await AssistantConversation.find({ user: oid(userId), expiresAt: { $gt: new Date() } })
    .select("key mode systemId character campaign draft messages updatedAt")
    .sort({ updatedAt: -1 })
    .limit(100)
    .lean<ConvDoc[]>();

  const characterIds = [...new Set(docs.flatMap((d) => (d.character ? [String(d.character)] : [])))];
  const characters = characterIds.length
    ? await Character.find({ _id: { $in: characterIds } })
        .select("name owner campaign campaignStatus sheet.classes sheet.classesSummary")
        .lean<CharDoc[]>()
    : [];
  // Borradores propios que siguen existiendo (los descartados no se titulan ni se enlazan)
  const draftIds = [...new Set(docs.flatMap((d) => (d.draft ? [String(d.draft)] : [])))];
  const drafts = draftIds.length
    ? await CharacterDraft.find({ _id: { $in: draftIds }, owner: oid(userId) }).select("name books").lean<{ _id: unknown; name?: string; books?: string[] }[]>()
    : [];
  const draftOf = new Map(drafts.map((d) => [String(d._id), d]));
  const campaignIds = [...new Set([
    ...docs.flatMap((d) => (d.campaign ? [String(d.campaign)] : [])),
    ...characters.flatMap((c) => (c.campaign ? [String(c.campaign)] : [])),
  ])];
  // Solo las campañas de las que sigue siendo miembro
  const campaigns = campaignIds.length
    ? await Campaign.find({ _id: { $in: campaignIds }, members: oid(userId) }).select("name owner").lean<{ _id: unknown; name: string; owner: unknown }[]>()
    : [];
  const campaignOf = new Map(campaigns.map((c) => [String(c._id), c]));
  const characterOf = new Map(characters.map((c) => [String(c._id), c]));

  // Mismas reglas que el contexto: el personaje propio; el ajeno, si es miembro de su campaña (pendiente: solo su DM)
  const canSeeCharacter = (id: string) => {
    const c = characterOf.get(id);
    if (!c) return null;
    if (String(c.owner) === userId) return c;
    const camp = c.campaign ? campaignOf.get(String(c.campaign)) : undefined;
    if (!camp) return null;
    return c.campaignStatus === "pending" && String(camp.owner) !== userId ? null : c;
  };
  const systemName = (id: string) => rpgSystems.find((s) => s.id === id)?.name ?? id;
  const classNames = (c: CharDoc) => {
    const list = c.sheet?.classesSummary?.map((k) => k.class?.name) ?? c.sheet?.classes?.map((k) => k.name) ?? [];
    return list.filter(Boolean).join(" / ");
  };

  return docs.flatMap((d): ConversationSummary[] => {
    const base = { key: d.key, systemId: d.systemId, messages: d.messages?.length ?? 0, updatedAt: (d.updatedAt ?? new Date()).toISOString() };
    const sys = systemName(d.systemId);
    if (d.mode === "general") {
      const title = d.systemId ? rpgSystems.find((s) => s.id === d.systemId)?.name ?? d.systemId : "Sin sistema";
      return [{ ...base, group: "general", kind: "General", title, detail: "Sin personaje ni campaña", href: null }];
    }
    if (d.mode === "campaign") {
      const camp = d.campaign ? campaignOf.get(String(d.campaign)) : undefined;
      if (!camp) return [];
      const role = String(camp.owner) === userId ? "Director" : "Jugador";
      return [{ ...base, group: "campaign", kind: "Campaña", title: camp.name, detail: `${sys} · ${role}`, href: `/campaigns/${String(d.campaign)}` }];
    }
    const theoretical = d.key.endsWith(":teorico") ? " · opciones teóricas" : "";
    if (d.character) {
      const c = canSeeCharacter(String(d.character));
      if (!c) return [];
      const detail = [classNames(c), sys].filter(Boolean).join(" · ") + theoretical;
      return [{ ...base, group: "character", kind: "Personaje", title: c.name, detail, href: `/characters/${String(d.character)}` }];
    }
    // Creador: sin personaje todavía; si era para una campaña, solo si sigue siendo miembro
    const camp = d.campaign ? campaignOf.get(String(d.campaign)) : undefined;
    if (d.campaign && !camp) return [];
    const draft = d.draft ? draftOf.get(String(d.draft)) : undefined;
    const params = new URLSearchParams({ system: d.systemId });
    if (camp) params.set("campaign", String(d.campaign));
    if (draft) {
      if (draft.books?.length) params.set("books", draft.books.join(","));
      params.set("draft", String(d.draft));
    }
    return [{
      ...base, group: "character", kind: "Personaje",
      title: draft ? `${draft.name?.trim() || "Personaje sin nombre"} (borrador)` : "Personaje nuevo",
      detail: `${sys}${camp ? ` · ${camp.name}` : ""}${theoretical}`,
      href: `/characters/new?${params.toString()}`,
    }];
  });
}

/** Borra una conversación del usuario por su clave (solo las suyas). */
export async function deleteConversationByKey(userId: string, key: string): Promise<void> {
  if (!mongoose.isValidObjectId(userId) || typeof key !== "string" || key.length > 120) return;
  await connectDB();
  await AssistantConversation.deleteOne({ user: oid(userId), key });
}
