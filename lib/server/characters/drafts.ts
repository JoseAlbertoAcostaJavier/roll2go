import "server-only";
// Borradores de personajes en la cuenta: el creador los guarda con «Guardar borrador» (o al salir con cambios) y
// «Mis personajes» los lista para seguirlos. Un usuario puede tener varios; cada uno se identifica por su id.
import { connectDB } from "@/lib/models/mongodb";
import { Campaign } from "@/lib/models/Campaign";
import { CharacterDraft } from "@/lib/models/CharacterDraft";
import { adoptCreationConversation } from "@/lib/server/chat/history";
import { isValidId } from "@/lib/server/ids";
import { fail, invalid, type Failure, type Result } from "@/lib/server/result";
import { system as rpgSystems } from "@/lib/utils/systems";

/** Tamaño máximo del formulario guardado (JSON). */
export const DRAFT_MAX_CHARS = 200_000;
/** Borradores por usuario. */
export const MAX_DRAFTS = 30;

export type DraftInput = {
  system: unknown;
  campaign: unknown;
  books: unknown;
  data: unknown;
  name: unknown;
  line: unknown;
  classIcon: unknown;
  stepsDone: unknown;
  stepsTotal: unknown;
};

export type DraftCard = {
  id: string;
  systemId: string;
  systemName: string;
  /** null sin campaña; `available: false` si ya no eres miembro o ya no existe (solo se puede descartar). */
  campaign: { id: string; name: string; available: boolean } | null;
  books: string[];
  name: string;
  line: string;
  classIcon: string;
  stepsDone: number;
  stepsTotal: number;
  updatedAt: string;
};

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) ? Math.min(Math.max(v, 0), 20) : 0);
const notFound = () => fail(404, "Borrador no encontrado.");

// Sistema con creador y campaña opcional (id válido); null si no son válidos
function keyOf(system: unknown, campaign: unknown): { systemId: string; campaign: string | null } | null {
  const sys = rpgSystems.find((s) => s.id === system && s.creator);
  if (!sys) return null;
  if (campaign === "" || campaign === null || campaign === undefined) return { systemId: sys.id, campaign: null };
  return typeof campaign === "string" && isValidId(campaign) ? { systemId: sys.id, campaign } : null;
}

// Comprueba lo que se guarda y lo deja listo para la base de datos. Con campaña, solo si eres miembro: es la misma
// comprobación que hace el creador al abrirse desde ella.
async function fieldsOf(userId: string, input: DraftInput): Promise<Failure | { fields: Record<string, unknown> }> {
  const key = keyOf(input.system, input.campaign);
  if (!key) return fail(400, "Sistema o campaña no válidos.");
  if (typeof input.data !== "string" || input.data.length > DRAFT_MAX_CHARS) return invalid({ data: "El borrador es demasiado grande." });
  try {
    const parsed: unknown = JSON.parse(input.data);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) throw new Error();
  } catch {
    return invalid({ data: "El borrador no es válido." });
  }
  if (key.campaign && !(await Campaign.exists({ _id: key.campaign, members: userId }))) return fail(404, "Campaña no encontrada.");
  return {
    fields: {
      systemId: key.systemId,
      campaign: key.campaign,
      books: Array.isArray(input.books) ? input.books.filter((b): b is string => typeof b === "string" && isValidId(b)).slice(0, 50) : [],
      data: input.data,
      name: text(input.name, 80),
      line: text(input.line, 200),
      classIcon: text(input.classIcon, 60),
      stepsDone: count(input.stepsDone),
      stepsTotal: count(input.stepsTotal),
    },
  };
}

/** Guarda un borrador nuevo (hasta MAX_DRAFTS por usuario). */
export async function createDraft(userId: string, input: DraftInput): Promise<Result<{ id: string; updatedAt: string }>> {
  await connectDB();
  const checked = await fieldsOf(userId, input);
  if ("ok" in checked) return checked;
  if ((await CharacterDraft.countDocuments({ owner: userId })) >= MAX_DRAFTS)
    return fail(400, `Tienes ${MAX_DRAFTS} borradores: termina o descarta alguno para guardar más.`);
  const doc = await CharacterDraft.create({ owner: userId, ...checked.fields });
  // Lo que se hablara con el asistente antes de guardar pasa a ser la conversación de este borrador
  await adoptCreationConversation(userId, String(checked.fields.systemId), checked.fields.campaign ? String(checked.fields.campaign) : null, String(doc._id));
  return { ok: true, id: String(doc._id), updatedAt: (doc.updatedAt ?? new Date()).toISOString() };
}

/** Sustituye el contenido de un borrador tuyo. */
export async function updateDraft(userId: string, id: string, input: DraftInput): Promise<Result<{ updatedAt: string }>> {
  if (!isValidId(id)) return notFound();
  await connectDB();
  const checked = await fieldsOf(userId, input);
  if ("ok" in checked) return checked;
  const saved = await CharacterDraft.findOneAndUpdate({ _id: id, owner: userId }, { $set: checked.fields }, { new: true })
    .select("updatedAt")
    .lean<{ updatedAt: Date }>();
  if (!saved) return notFound();
  return { ok: true, updatedAt: saved.updatedAt.toISOString() };
}

/** Borra un borrador tuyo (si ya no existe, no pasa nada). */
export async function deleteDraft(userId: string, id: unknown): Promise<Result> {
  if (typeof id !== "string" || !isValidId(id)) return notFound();
  await connectDB();
  await CharacterDraft.deleteOne({ _id: id, owner: userId });
  return { ok: true };
}

/** El borrador que abre el creador, si es tuyo y del mismo sistema y campaña. */
export async function getDraft(userId: string, id: string, system: string, campaign: string | null) {
  if (!isValidId(id)) return null;
  await connectDB();
  const d = await CharacterDraft.findOne({ _id: id, owner: userId, systemId: system, campaign: campaign ?? null })
    .select("data updatedAt")
    .lean<{ _id: unknown; data: string; updatedAt: Date }>();
  return d ? { id: String(d._id), data: d.data, updatedAt: d.updatedAt.toISOString() } : null;
}

type DraftDoc = {
  _id: unknown; systemId: string; campaign: unknown; books: string[]; name: string; line: string; classIcon: string;
  stepsDone: number; stepsTotal: number; updatedAt: Date;
};

/** Los borradores del usuario, del más reciente al más antiguo, para «Mis personajes». */
export async function listDrafts(userId: string, system?: string | null): Promise<DraftCard[]> {
  await connectDB();
  const docs = await CharacterDraft.find({ owner: userId, ...(system ? { systemId: system } : {}) })
    .select("systemId campaign books name line classIcon stepsDone stepsTotal updatedAt")
    .sort({ updatedAt: -1 })
    .limit(MAX_DRAFTS)
    .lean<DraftDoc[]>();
  const campaignIds = [...new Set(docs.flatMap((d) => (d.campaign ? [String(d.campaign)] : [])))];
  const campaigns = campaignIds.length
    ? await Campaign.find({ _id: { $in: campaignIds } }).select("name members").lean<{ _id: unknown; name: string; members: unknown[] }[]>()
    : [];
  const byId = new Map(campaigns.map((c) => [String(c._id), c]));

  return docs.map((d) => {
    const cid = d.campaign ? String(d.campaign) : null;
    const c = cid ? byId.get(cid) : undefined;
    return {
      id: String(d._id),
      systemId: d.systemId,
      systemName: rpgSystems.find((s) => s.id === d.systemId)?.name ?? d.systemId,
      campaign: cid
        ? { id: cid, name: c?.name ?? "Campaña eliminada", available: !!c && (c.members ?? []).some((m) => String(m) === userId) }
        : null,
      books: d.books ?? [],
      name: d.name ?? "",
      line: d.line ?? "",
      classIcon: d.classIcon ?? "",
      stepsDone: d.stepsDone ?? 0,
      stepsTotal: d.stepsTotal ?? 0,
      updatedAt: d.updatedAt.toISOString(),
    };
  });
}

/** Dirección del creador que sigue un borrador (mismo sistema, campaña y libros, y su id). */
export function draftHref(d: Pick<DraftCard, "id" | "systemId" | "campaign" | "books">) {
  const params = new URLSearchParams({ system: d.systemId });
  if (d.campaign) params.set("campaign", d.campaign.id);
  if (d.books.length) params.set("books", d.books.join(","));
  params.set("draft", d.id);
  return `/characters/new?${params.toString()}`;
}
