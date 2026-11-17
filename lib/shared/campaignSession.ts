// Validación de la próxima sesión, la asistencia y la subida de nivel por hitos. Pura: la usan el navegador y el servidor.

export const RSVP_ANSWERS = ["yes", "maybe", "no"] as const;
export type RsvpAnswer = (typeof RSVP_ANSWERS)[number];
/** Los botones de «¿Asistirás a la sesión?» y tu propia respuesta, en primera persona. */
export const RSVP_LABELS: Record<RsvpAnswer, string> = { yes: "Asistiré", maybe: "Quizá", no: "No puedo" };
/** El recuento del grupo («Asistirán (3): Ana, Leo…»). */
export const RSVP_GROUP_LABELS: Record<RsvpAnswer, string> = { yes: "Asistirán", maybe: "Quizá", no: "No pueden" };

export const MAX_PLACE = 200;
export const MAX_SESSION_NOTE = 500;
// Una sesión se puede fijar como mucho con un año de antelación (y no más de un día en el pasado, por zonas horarias)
const MAX_AHEAD_MS = 366 * 24 * 60 * 60 * 1000;
const MAX_PAST_MS = 24 * 60 * 60 * 1000;

export type SessionInput = { at: Date; place: string; note: string };

/** Valida los datos de la próxima sesión. `now` se puede fijar en los tests. */
export function parseSessionBody(
  body: { at?: unknown; place?: unknown; note?: unknown },
  now: number = Date.now(),
): { errors: Record<string, string>; value: SessionInput } {
  const errors: Record<string, string> = {};
  const at = typeof body.at === "string" ? new Date(body.at) : new Date(NaN);
  const place = typeof body.place === "string" ? body.place.trim() : "";
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (Number.isNaN(at.getTime())) errors.at = "Elige el día y la hora de la sesión.";
  else if (at.getTime() < now - MAX_PAST_MS) errors.at = "La fecha ya ha pasado.";
  else if (at.getTime() > now + MAX_AHEAD_MS) errors.at = "Elige una fecha dentro del próximo año.";
  if (place.length > MAX_PLACE) errors.place = `Máximo ${MAX_PLACE} caracteres.`;
  if (note.length > MAX_SESSION_NOTE) errors.note = `Máximo ${MAX_SESSION_NOTE} caracteres.`;

  return { errors, value: { at, place, note } };
}

export function parseRsvp(answer: unknown): RsvpAnswer | null {
  return RSVP_ANSWERS.find((a) => a === answer) ?? null;
}

/** Nivel al que sube el grupo por hitos (2–20). */
export function parseMilestoneLevel(level: unknown): number | null {
  const n = typeof level === "number" ? level : typeof level === "string" ? Number(level) : NaN;
  return Number.isInteger(n) && n >= 2 && n <= 20 ? n : null;
}

/** Si `place` es un enlace (Discord, Foundry, Roll20…), para mostrarlo como tal. Solo http(s). */
export function placeUrl(place: string): string | null {
  const text = place.trim();
  if (!/^https?:\/\/\S+$/i.test(text)) return null;
  try {
    const url = new URL(text);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

/** Recuento de respuestas por tipo. */
export function rsvpCounts(rsvp: { answer: RsvpAnswer }[]): Record<RsvpAnswer, number> {
  const out: Record<RsvpAnswer, number> = { yes: 0, maybe: 0, no: 0 };
  for (const r of rsvp) out[r.answer]++;
  return out;
}

/** Saca el código de una invitación de lo que se pega: el código suelto o el enlace completo («https://…/join/abc123»). */
export function inviteCodeFrom(raw: string): string | null {
  const text = raw.trim();
  if (!text) return null;
  const fromUrl = text.match(/\/join\/([^/?#\s]+)/);
  const code = fromUrl ? fromUrl[1] : text;
  return /^[A-Za-z0-9_-]{4,64}$/.test(code) ? code : null;
}
