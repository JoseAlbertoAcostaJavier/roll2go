import "server-only";
import mongoose from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { Character } from "@/lib/models/Character";
import { Campaign } from "@/lib/models/Campaign";
import { loadCampaignContext } from "@/lib/server/campaigns/campaignContext";
import { loadCharacterFor } from "@/lib/server/characters/characterAccess";
import { getEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { derive } from "@/lib/rules/dnd2024/derive";
import { loadSheetEntries } from "@/lib/rules/dnd2024/sheet/sheetEntries";
import { assistantSnapshot, characterProfile } from "@/lib/rules/dnd2024/sheet/assistantSnapshot";
import type { CharacterProfile } from "@/lib/rules/catalog/catalogContextText";
import { draftPreviewSheet, parseAssistantDraft, restrictDraftToBooks } from "@/lib/rules/dnd2024/creation/assistantDraft";
import { system as rpgSystems } from "@/lib/utils/systems";
import {
  ASSISTANT_MODES, CHARACTER_STAGES, CREATION_STEP_LABELS,
  type AssistantDraft, type AssistantMode, type AssistantRequestContext, type CharacterStage,
} from "@/lib/shared/assistant";

/* Resolución del contexto del Asistente de Rol en el servidor (fase 1).

   El navegador pide un modo y unos ids; aquí se decide qué se usa de verdad:
   - personaje: el dueño lo ve en todas las etapas; un miembro de su campaña, solo en la ficha (y si la solicitud está
     pendiente, solo el DM), igual que `loadCharacterFor`. Edición y subida de nivel, solo el dueño;
   - campaña: solo si el usuario es miembro; el rol (DM o jugador) sale de la campaña, nunca del cliente;
   - sistema: el del personaje o la campaña. El que manda el cliente solo vale en modo general y en el creador sin
     campaña (un borrador aún no tiene sistema guardado).
   Un id mal formado, inexistente o ajeno da el mismo error (404) y el mismo texto: no se distingue si existe. */

export type CampaignData = NonNullable<Awaited<ReturnType<typeof loadCampaignContext>>>;

export type CharacterRow = {
  owner: string;
  systemId: string;
  name: string;
  campaign: string | null;
  campaignStatus?: string | null;
};

/** Accesos a datos que necesita la resolución (inyectables en las pruebas). */
export type ContextDeps = {
  findCharacter(id: string): Promise<CharacterRow | null>;
  /** Contexto de campaña si el usuario es miembro; null si no (o no existe). */
  loadCampaign(userId: string, campaignId: string, question?: string): Promise<CampaignData | null>;
  /** Ficha compacta de un personaje guardado (vuelve a comprobar el acceso); null si no hay motor o no se puede. */
  characterSnapshot(userId: string, characterId: string, name: string, stage: CharacterStage): Promise<Snapshot | null>;
  /** Ficha provisional del borrador, solo con los libros que puede usar (los de la campaña si se adapta). */
  draftSnapshot(userId: string, systemId: string, campaignId: string | undefined, draft: AssistantDraft): Promise<Snapshot | null>;
};

/** Ficha compacta para el prompt y clases y niveles para filtrar el catálogo. */
export type Snapshot = { text: string; profile: CharacterProfile };

export type ResolvedAssistantContext = {
  mode: AssistantMode;
  systemId: string;
  systemName: string;
  /** El sistema lo fija el personaje o la campaña (el panel no deja cambiarlo). */
  locked: boolean;
  /** DM de la campaña del contexto, decidido por el servidor. */
  isDm: boolean;
  campaignId?: string;
  campaign?: CampaignData;
  character?: {
    id?: string;
    name?: string;
    stage: CharacterStage;
    stepLabel?: string;
    /** Borrador sin guardar (creador). */
    draft: boolean;
    /** Ficha compacta (`<personaje>`), calculada en el servidor; sin ella, el prompt pide los datos al usuario. */
    snapshot?: string;
    /** Clases y niveles: la búsqueda del catálogo quita los rasgos que no le sirven. */
    profile?: CharacterProfile;
    /** Tiene campaña, pero el usuario quitó «Adaptar a campaña»: las opciones son teóricas. */
    campaignOff?: boolean;
  };
};

export type ContextResult =
  | { ok: true; context: ResolvedAssistantContext }
  | { ok: false; status: 400 | 401 | 404; error: string };

export const CONTEXT_ERRORS = {
  badRequest: "Petición no válida.",
  noSystem: "Elige primero un sistema de rol.",
  signIn: "Inicia sesión para usar el asistente con tu personaje o tu campaña.",
  // Mismo texto si no existe y si no es tuyo: no revela nada
  notFound: "No se ha encontrado ese personaje o esa campaña, o no tienes acceso.",
} as const;

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);

/**
 * Lee del cuerpo solo los campos del contrato y los valida en forma. Lo demás (`isDm`, `ownerId`, permisos…) se ignora.
 * Devuelve null si el modo o la etapa no son válidos. Sin `mode`, es el modo general (clientes anteriores).
 */
export function parseRequestContext(body: Record<string, unknown>): AssistantRequestContext | null {
  const mode = body.mode === undefined ? "general" : body.mode;
  if (!ASSISTANT_MODES.includes(mode as AssistantMode)) return null;
  const out: AssistantRequestContext = { mode: mode as AssistantMode };
  const systemId = str(body.systemId);
  if (systemId) out.systemId = systemId.slice(0, 40);
  const campaignId = str(body.campaignId);
  if (campaignId) out.campaignId = campaignId.slice(0, 40);
  const characterId = str(body.characterId);
  if (characterId) out.characterId = characterId.slice(0, 40);
  if (out.mode === "character") {
    if (!CHARACTER_STAGES.includes(body.stage as CharacterStage)) return null;
    out.stage = body.stage as CharacterStage;
    const step = str(body.step);
    if (step && Object.hasOwn(CREATION_STEP_LABELS, step)) out.step = step;
    if (body.adaptToCampaign === false) out.adaptToCampaign = false;
    // El borrador solo vale en el creador; se valida en la resolución (forma, tamaño y libros)
    if (out.stage === "creation" && body.draft !== undefined) out.draft = body.draft;
    // Solo da nombre a la conversación (no autoriza nada): un id de 24 hexadecimales o nada
    const draftId = str(body.draftId);
    if (out.stage === "creation" && draftId && /^[a-f0-9]{24}$/i.test(draftId)) out.draftId = draftId;
  }
  return out;
}

const systemById = (id: string | undefined) => rpgSystems.find((s) => s.id === id);

/** Decide el contexto efectivo de una petición. `userId` sale de la sesión (null = visitante). */
export async function resolveAssistantContext(
  req: AssistantRequestContext,
  userId: string | null,
  deps: ContextDeps,
  /** La pregunta (y la anterior): elige qué partes del diario, el foro y el homebrew de la campaña entran. */
  question = "",
): Promise<ContextResult> {
  const fail = (status: 400 | 401 | 404, error: string): ContextResult => ({ ok: false, status, error });

  if (req.mode === "general") {
    // Sin sistema también se puede preguntar (dudas generales de rol o de Roll2Go): sin catálogo ni reglas concretas
    if (!req.systemId) return { ok: true, context: { mode: "general", systemId: "", systemName: "", locked: false, isDm: false } };
    const sys = systemById(req.systemId);
    if (!sys) return fail(400, CONTEXT_ERRORS.noSystem);
    return { ok: true, context: { mode: "general", systemId: sys.id, systemName: sys.name, locked: false, isDm: false } };
  }

  // Personaje o campaña: siempre con sesión
  if (!userId) return fail(401, CONTEXT_ERRORS.signIn);

  if (req.mode === "campaign") {
    if (!req.campaignId || !OBJECT_ID.test(req.campaignId)) return fail(404, CONTEXT_ERRORS.notFound);
    const campaign = await deps.loadCampaign(userId, req.campaignId, question);
    const sys = campaign && systemById(campaign.systemId);
    if (!campaign || !sys) return fail(404, CONTEXT_ERRORS.notFound);
    return {
      ok: true,
      context: {
        mode: "campaign", systemId: sys.id, systemName: sys.name, locked: true,
        isDm: campaign.isDm, campaignId: req.campaignId, campaign,
      },
    };
  }

  const stage = req.stage!;
  const stepLabel = req.step ? CREATION_STEP_LABELS[req.step] : undefined;

  // Creador: el personaje aún no existe. El sistema es el de la campaña si se crea para una; si no, el pedido (con
  // creador en Roll2Go)
  if (stage === "creation") {
    if (req.characterId) return fail(400, CONTEXT_ERRORS.badRequest);
    let campaign: CampaignData | null = null;
    if (req.campaignId) {
      if (!OBJECT_ID.test(req.campaignId)) return fail(404, CONTEXT_ERRORS.notFound);
      campaign = await deps.loadCampaign(userId, req.campaignId, question);
      if (!campaign) return fail(404, CONTEXT_ERRORS.notFound);
    }
    const sys = systemById(campaign?.systemId ?? req.systemId);
    if (!sys?.creator) return fail(400, CONTEXT_ERRORS.noSystem);
    const adapt = campaign && req.adaptToCampaign !== false ? campaign : null;
    const draft = req.draft === undefined ? null : parseAssistantDraft(req.draft);
    const snapshot = draft
      ? await deps.draftSnapshot(userId, sys.id, adapt ? req.campaignId : undefined, draft)
      : null;
    return {
      ok: true,
      context: {
        mode: "character", systemId: sys.id, systemName: sys.name, locked: true,
        isDm: adapt?.isDm ?? false,
        ...(adapt ? { campaignId: req.campaignId, campaign: adapt } : {}),
        character: {
          stage, stepLabel, draft: true,
          ...(draft?.name ? { name: draft.name } : {}),
          ...(snapshot ? { snapshot: snapshot.text, profile: snapshot.profile } : {}),
          ...(campaign && !adapt ? { campaignOff: true } : {}),
        },
      },
    };
  }

  // Ficha, edición y subida de nivel: un personaje guardado
  if (!req.characterId || !OBJECT_ID.test(req.characterId)) return fail(404, CONTEXT_ERRORS.notFound);
  const ch = await deps.findCharacter(req.characterId);
  if (!ch) return fail(404, CONTEXT_ERRORS.notFound);
  const sys = systemById(ch.systemId);
  if (!sys) return fail(404, CONTEXT_ERRORS.notFound);

  const isOwner = ch.owner === userId;
  const pending = ch.campaignStatus === "pending";
  // La campaña del personaje: solo si el usuario es miembro (lo comprueba loadCampaign)
  const campaign = ch.campaign ? await deps.loadCampaign(userId, ch.campaign, question) : null;
  if (!isOwner) {
    // Editar o subir de nivel: solo el dueño. Ver la ficha: miembros de su campaña (pendiente: solo el DM)
    if (stage !== "sheet" || !campaign || (pending && !campaign.isDm)) return fail(404, CONTEXT_ERRORS.notFound);
  }
  // Las reglas de la campaña se aplican si el personaje está aprobado en ella y no se ha quitado «Adaptar a campaña»
  const approved = campaign && !pending && campaign.systemId === ch.systemId ? campaign : null;
  const useCampaign = approved && req.adaptToCampaign !== false ? approved : null;
  const snapshot = await deps.characterSnapshot(userId, req.characterId, ch.name, stage);

  return {
    ok: true,
    context: {
      mode: "character", systemId: sys.id, systemName: sys.name, locked: true,
      // El DM que mira la ficha de un jugador sigue siendo DM aunque quite la adaptación
      isDm: approved?.isDm ?? false,
      ...(useCampaign ? { campaignId: ch.campaign!, campaign: useCampaign } : {}),
      character: {
        id: req.characterId, name: ch.name, stage, draft: false,
        ...(snapshot ? { snapshot: snapshot.text, profile: snapshot.profile } : {}),
        ...(approved && !useCampaign ? { campaignOff: true } : {}),
      },
    },
  };
}

/** Accesos reales a MongoDB. */
export const dbContextDeps: ContextDeps = {
  async findCharacter(id) {
    if (!mongoose.isValidObjectId(id)) return null;
    await connectDB();
    const c = await Character.findById(id)
      .select("owner systemId name campaign campaignStatus")
      .lean<{ owner: unknown; systemId: string; name: string; campaign?: unknown; campaignStatus?: string }>();
    if (!c) return null;
    return {
      owner: String(c.owner),
      systemId: c.systemId,
      name: c.name,
      campaign: c.campaign ? String(c.campaign) : null,
      campaignStatus: c.campaignStatus ?? null,
    };
  },
  loadCampaign: loadCampaignContext,
  async characterSnapshot(userId, characterId, name, stage) {
    try {
      // Solo D&D 2024 tiene motor de reglas; loadCharacterFor vuelve a comprobar el acceso
      const found = await loadCharacterFor(userId, characterId, "read");
      if (!found) return null;
      const d = derive(found.sheet, found.entries);
      return {
        text: assistantSnapshot(found.sheet, d, found.entries, { name, draft: false }),
        profile: characterProfile(d, found.entries, stage === "level-up"),
      };
    } catch (err) {
      console.warn("Asistente sin ficha del personaje:", err);
      return null;
    }
  },
  async draftSnapshot(userId, systemId, campaignId, raw) {
    if (systemId !== "dnd-2024") return null;
    try {
      const books = await usableBooks({ userId, systemId, campaignId });
      const { draft, removed } = restrictDraftToBooks(raw, books);
      const sheet = draftPreviewSheet(draft);
      const entries = await loadSheetEntries(sheet, books, getEntries);
      const d = derive(sheet, entries);
      return {
        text: assistantSnapshot(sheet, d, entries, { name: draft.name, draft: true, missing: draft.missing, removed }),
        profile: characterProfile(d, entries),
      };
    } catch (err) {
      console.warn("Asistente sin borrador del personaje:", err);
      return null;
    }
  },
};

/**
 * Accesos ligeros para el historial (/api/chat/history): las mismas reglas de propiedad y pertenencia, pero sin montar
 * el contexto de la campaña (diario, foro…) ni la ficha calculada, que solo hacen falta para preguntar al modelo.
 */
export const historyContextDeps: ContextDeps = {
  findCharacter: dbContextDeps.findCharacter,
  async loadCampaign(userId, campaignId) {
    if (!mongoose.isValidObjectId(campaignId) || !mongoose.isValidObjectId(userId)) return null;
    await connectDB();
    const c = await Campaign.findOne({ _id: campaignId, members: userId }).select("systemId owner").lean<{ systemId: string; owner: unknown }>();
    return c ? { systemId: c.systemId, isDm: String(c.owner) === userId, context: "" } : null;
  },
  characterSnapshot: async () => null,
  draftSnapshot: async () => null,
};
