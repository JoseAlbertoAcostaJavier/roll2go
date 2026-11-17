import "server-only";
// Próxima sesión (fijar, quitar y responder si vienes), notas del DM editadas en el sitio y subida de nivel por hitos.
// `ctx` viene de requireMember / requireDm.
import { Campaign } from "@/lib/models/Campaign";
import mongoose from "mongoose";
import { Character } from "@/lib/models/Character";
import type { MemberContext } from "@/lib/server/campaigns/campaignApi";
import { notify } from "@/lib/server/notifications/notify";
import { fail, invalid, type Result } from "@/lib/server/result";
import { parseMilestoneLevel, parseRsvp, parseSessionBody } from "@/lib/shared/campaignSession";

const logError = (err: unknown) => console.error("No se pudo enviar el aviso:", err);

/** Fija o cambia la próxima sesión (solo el DM). Si cambia el día, las respuestas anteriores dejan de valer. */
export async function setNextSession(ctx: MemberContext, body: Record<string, unknown>): Promise<Result> {
  const { errors, value } = parseSessionBody(body);
  if (Object.keys(errors).length > 0) return invalid(errors);

  try {
    const current = await Campaign.findById(ctx.campaign._id).select("name nextSession").lean();
    if (!current) return fail(404, "Campaña no encontrada.");
    const sameDay = current.nextSession?.at && new Date(current.nextSession.at).getTime() === value.at.getTime();
    await Campaign.updateOne(
      { _id: ctx.campaign._id },
      [{ $set: { nextSession: {
        at: { $literal: value.at },
        place: { $literal: value.place },
        note: { $literal: value.note },
        rsvp: { $cond: [
          { $eq: ["$nextSession.at", value.at] },
          { $ifNull: ["$nextSession.rsvp", []] },
          [],
        ] },
      } } }],
      { timestamps: false, updatePipeline: true },
    );
    // Aviso a los jugadores solo si la fecha es nueva (cambiar el lugar o la nota no avisa otra vez)
    if (!sameDay) {
      for (const member of ctx.campaign.members.map(String)) {
        if (member === ctx.session.id) continue;
        notify({ user: member, type: "campaign_session", actor: ctx.session.id, campaign: String(ctx.campaign._id) }).catch(logError);
      }
    }
    return { ok: true };
  } catch (err) {
    console.error("Error al fijar la sesión:", err);
    return fail(500, "No se pudo guardar la sesión. Inténtalo de nuevo.");
  }
}

export async function clearNextSession(ctx: MemberContext): Promise<Result> {
  try {
    await Campaign.updateOne({ _id: ctx.campaign._id }, { $unset: { nextSession: "" } }, { timestamps: false });
    return { ok: true };
  } catch (err) {
    console.error("Error al quitar la sesión:", err);
    return fail(500, "No se pudo quitar la sesión.");
  }
}

/** Respuesta de un jugador a la próxima sesión: asistiré, quizá o no puedo. El DM no responde: la convoca él. */
export async function answerSession(ctx: MemberContext, answer: unknown, sessionAt?: unknown): Promise<Result> {
  if (ctx.isDm) return fail(403, "Diriges esta campaña: la asistencia solo la responden los jugadores.");
  const value = parseRsvp(answer);
  if (!value) return fail(400, "Respuesta no válida.");
  try {
    const me = new mongoose.Types.ObjectId(ctx.session.id);
    const at = typeof sessionAt === "string" ? new Date(sessionAt) : null;
    if (sessionAt !== undefined && (!at || Number.isNaN(at.getTime()))) return fail(400, "Fecha de sesión no válida.");
    // Una sola operación: dos pestañas no pueden duplicar la respuesta. La fecha evita
    // contestar accidentalmente a otra convocatoria si el DM la cambia mientras se responde.
    const pulled = await Campaign.updateOne(
      // owner ≠ yo también en la escritura, por si la campaña cambió de DM entre la lectura y esta respuesta
      { _id: ctx.campaign._id, members: me, owner: { $ne: me }, "nextSession.at": at ?? { $exists: true } },
      [{ $set: { "nextSession.rsvp": { $concatArrays: [
        { $filter: { input: { $ifNull: ["$nextSession.rsvp", []] }, as: "r", cond: { $ne: ["$$r.user", me] } } },
        [{ user: me, answer: value }],
      ] } } }],
      { timestamps: false, updatePipeline: true },
    );
    if (pulled.matchedCount === 0) return fail(409, "La convocatoria ha cambiado. Recarga para ver la próxima sesión.");
    return { ok: true };
  } catch (err) {
    console.error("Error al responder a la sesión:", err);
    return fail(500, "No se pudo guardar tu respuesta.");
  }
}

/** Notas privadas del DM, editadas desde el resumen sin pasar por el formulario de la campaña. */
export async function saveDmNotes(ctx: MemberContext, notes: unknown): Promise<Result> {
  if (typeof notes !== "string") return fail(400, "Notas no válidas.");
  if (notes.length > 20000) return invalid({ notes: "Las notas son demasiado largas (máximo 20 000 caracteres)." });
  try {
    await Campaign.updateOne({ _id: ctx.campaign._id, owner: ctx.session.id }, { $set: { privateNotes: notes } }, { timestamps: false });
    return { ok: true };
  } catch (err) {
    console.error("Error al guardar las notas del DM:", err);
    return fail(500, "No se pudieron guardar las notas.");
  }
}

/** Subida por hitos: avisa a cada jugador con un personaje aprobado por debajo de ese nivel. No toca las fichas. */
export async function milestoneLevelUp(ctx: MemberContext, level: unknown): Promise<Result<{ notified: number }>> {
  const target = parseMilestoneLevel(level);
  if (!target) return fail(400, "Elige un nivel entre 2 y 20.");
  try {
    const characters = await Character.find({ campaign: ctx.campaign._id, campaignStatus: { $ne: "pending" } })
      .select("_id owner sheet.levels sheet.classes.level sheet.classesSummary.level")
      .lean();
    let notified = 0;
    for (const c of characters) {
      const sheet = (c.sheet ?? {}) as { levels?: unknown[]; classes?: { level?: number }[]; classesSummary?: { level?: number }[] };
      const current = sheet.levels?.length
        ?? (sheet.classesSummary ?? sheet.classes ?? []).reduce((sum, k) => sum + (k.level ?? 0), 0);
      if (current >= target) continue;
      notified++;
      notify({
        user: String(c.owner),
        type: "campaign_level_up",
        actor: ctx.session.id,
        campaign: String(ctx.campaign._id),
        character: String(c._id),
        text: String(target),
      }).catch(logError);
    }
    return { ok: true, notified };
  } catch (err) {
    console.error("Error en la subida por hitos:", err);
    return fail(500, "No se pudo avisar al grupo.");
  }
}
