import "server-only";
// Valida los datos de una nota del diario (el servidor repite las comprobaciones del navegador).
// kind "session": resumen de una sesión jugada, con su número y el día en que se jugó (los dos opcionales).
// kind "note": puede ir ligada a un resumen de sesión (relatedSession); que exista y se pueda ver lo comprueba
// logEntries, que tiene la campaña.
export function parseLogBody(body: {
  title?: unknown;
  content?: unknown;
  visibility?: unknown;
  kind?: unknown;
  sessionNumber?: unknown;
  playedAt?: unknown;
  relatedSession?: unknown;
}) {
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const content = typeof body.content === "string" ? body.content : "";
  const visibility = body.visibility;
  const kind = body.kind === "session" ? "session" : "note";

  const errors: Record<string, string> = {};
  if (title.length < 1 || title.length > 120)
    errors.title = "El título es obligatorio (máximo 120 caracteres).";
  if (!content.trim()) errors.content = "Escribe el contenido de la nota.";
  else if (content.length > 50000)
    errors.content = "La nota es demasiado larga.";
  if (visibility !== "public" && visibility !== "private")
    errors.visibility = "Elige si la nota es pública o privada.";

  let sessionNumber: number | undefined;
  let playedAt: Date | undefined;
  if (kind === "session") {
    if (body.sessionNumber !== undefined && body.sessionNumber !== null && body.sessionNumber !== "") {
      const n = Number(body.sessionNumber);
      if (!Number.isInteger(n) || n < 0 || n > 9999) errors.sessionNumber = "Escribe un número de sesión entre 0 y 9999.";
      else sessionNumber = n;
    }
    if (typeof body.playedAt === "string" && body.playedAt) {
      const d = new Date(body.playedAt);
      if (Number.isNaN(d.getTime())) errors.playedAt = "Fecha no válida.";
      else if (d.getTime() > Date.now() + 24 * 60 * 60 * 1000) errors.playedAt = "La sesión no puede ser de una fecha futura.";
      else playedAt = d;
    }
  }

  let relatedSession: string | undefined;
  if (kind === "note" && body.relatedSession !== undefined && body.relatedSession !== null && body.relatedSession !== "") {
    if (typeof body.relatedSession !== "string" || !/^[0-9a-f]{24}$/i.test(body.relatedSession))
      errors.relatedSession = "Elige una sesión de la lista.";
    else relatedSession = body.relatedSession;
  }

  return {
    errors,
    value: {
      title,
      content,
      visibility: visibility as "public" | "private",
      kind: kind as "session" | "note",
      sessionNumber,
      playedAt,
      // Siempre presente: en un resumen (o sin elegir), undefined quita el vínculo al editar
      relatedSession,
    },
  };
}
