"use client";

import { useId, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarPlus, ExternalLink, LoaderCircle, MapPin } from "lucide-react";
import SessionDate from "@/app/components/campaigns/SessionDate";
import { errorClass, field, labelClass, primaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";
import { MAX_PLACE, MAX_SESSION_NOTE, placeUrl, RSVP_ANSWERS, RSVP_LABELS, type RsvpAnswer } from "@/lib/shared/campaignSession";

type Person = { id: string; displayName: string };
type Session = { at: string; place: string; note: string; rsvp: { userId: string; answer: RsvpAnswer }[] };

// «2026-11-22T17:00:00Z» → «2026-11-22T18:00» en la hora del navegador (para <input type="datetime-local">)
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/* «Próxima sesión»: la pregunta número uno de cualquier grupo. El DM la fija (día, hora, lugar o enlace y una nota);
   cada participante responde Voy / Quizá / No puedo y todos ven quién viene. */
export default function NextSessionCard({
  campaignId,
  session,
  isDm,
  userId,
  people,
  hadSession,
}: {
  campaignId: string;
  session: Session | null;
  isDm: boolean;
  userId: string;
  people: Person[];
  hadSession: boolean;
}) {
  const router = useRouter();
  const uid = useId();
  const [editing, setEditing] = useState(false);
  const [at, setAt] = useState(session ? toLocalInput(session.at) : "");
  const [place, setPlace] = useState(session?.place ?? "");
  const [note, setNote] = useState(session?.note ?? "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  const mine = session?.rsvp.find((r) => r.userId === userId)?.answer ?? null;
  const nameOf = (id: string) => people.find((p) => p.id === id)?.displayName ?? "Alguien";
  const pending = session ? people.filter((p) => !session.rsvp.some((r) => r.userId === p.id)) : [];

  function editSession() {
    setAt(session ? toLocalInput(session.at) : "");
    setPlace(session?.place ?? "");
    setNote(session?.note ?? "");
    setErrors({});
    setError("");
    setEditing(true);
  }

  async function call(url: string, method: "PUT" | "DELETE", body?: unknown, key = "save") {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      const res = await fetch(url, {
        method,
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) setErrors(data.errors);
        else setError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return false;
      }
      router.refresh();
      if (RSVP_ANSWERS.includes(key as RsvpAnswer)) setNotice(`Respuesta guardada: ${RSVP_LABELS[key as RsvpAnswer]}.`);
      return true;
    } catch {
      setError("No se pudo conectar con el servidor.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErrors({});
    if (!at) {
      setErrors({ at: "Elige el día y la hora de la sesión." });
      document.getElementById(`${uid}-at`)?.focus();
      return;
    }
    const ok = await call(`/api/campaigns/${campaignId}/session`, "PUT", { at: new Date(at).toISOString(), place, note });
    if (ok) setEditing(false);
  }

  const heading = (
    <h2 id={`${uid}-title`} className="flex items-center gap-2 font-heading text-lg font-bold">
      <CalendarClock size={18} className="text-muted" aria-hidden="true" /> Próxima sesión
    </h2>
  );

  // Formulario del DM (fijar o cambiar)
  if (isDm && editing) {
    return (
      <section aria-labelledby={`${uid}-title`} className="rounded-xl border border-line-strong bg-surface p-5">
        <div className="mb-4">{heading}</div>
        <form onSubmit={save} noValidate className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor={`${uid}-at`} className={labelClass}>Día y hora</label>
              <input
                id={`${uid}-at`}
                type="datetime-local"
                value={at}
                onChange={(e) => setAt(e.target.value)}
                aria-invalid={!!errors.at}
                aria-describedby={errors.at ? `${uid}-at-error` : undefined}
                className={`${field} [color-scheme:dark]`}
              />
              {errors.at && <p id={`${uid}-at-error`} className={errorClass}>{errors.at}</p>}
            </div>
            <div>
              <label htmlFor={`${uid}-place`} className={labelClass}>Dónde</label>
              <input
                id={`${uid}-place`}
                value={place}
                maxLength={MAX_PLACE}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="Casa de Ana, Discord o el enlace del VTT"
                aria-invalid={!!errors.place}
                aria-describedby={errors.place ? `${uid}-place-error` : undefined}
                className={field}
              />
              {errors.place && <p id={`${uid}-place-error`} className={errorClass}>{errors.place}</p>}
            </div>
          </div>
          <div>
            <label htmlFor={`${uid}-note`} className={labelClass}>Nota para el grupo <span className="font-normal text-muted">(opcional)</span></label>
            <input
              id={`${uid}-note`}
              value={note}
              maxLength={MAX_SESSION_NOTE}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Traed las fichas subidas a nivel 4"
              aria-invalid={!!errors.note}
              aria-describedby={errors.note ? `${uid}-note-error` : undefined}
              className={field}
            />
            {errors.note && <p id={`${uid}-note-error`} role="alert" className={errorClass}>{errors.note}</p>}
          </div>
          {error && <p role="alert" className="text-sm text-brand-soft">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={busy !== null} className={primaryButton}>
              {busy === "save" && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
              {session ? "Guardar cambios" : "Fijar sesión"}
            </button>
            <button type="button" onClick={() => setEditing(false)} disabled={busy !== null} className="min-h-10 px-2 text-sm text-muted hover:text-fg">
              Cancelar
            </button>
          </div>
          <p className="text-xs text-muted">Al fijar una fecha nueva, se avisa al grupo y las respuestas empiezan de cero.</p>
        </form>
      </section>
    );
  }

  // Sin sesión fijada
  if (!session) {
    return (
      <section aria-labelledby={`${uid}-title`} className="rounded-xl border border-line bg-panel p-5 sm:p-6">
        {heading}
        <p className="mt-2 text-sm text-muted">
          {isDm
            ? hadSession
              ? "La última sesión ya pasó. Fija la siguiente para que el grupo diga si viene."
              : "Fija cuándo y dónde jugáis: el grupo recibirá un aviso y podrá decir si viene."
            : "El DM aún no ha fijado la próxima sesión."}
        </p>
        {isDm && (
          <button type="button" onClick={editSession} className={`${primaryButton} mt-4`}>
            <CalendarPlus size={16} aria-hidden="true" /> Fijar la próxima sesión
          </button>
        )}
      </section>
    );
  }

  const url = placeUrl(session.place);
  return (
    <section aria-labelledby={`${uid}-title`} className="rounded-xl border border-line-strong bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {heading}
        {isDm && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={editSession} className={`${secondaryButtonSm} min-h-11`}>Cambiar</button>
            <button
              type="button"
              onClick={() => call(`/api/campaigns/${campaignId}/session`, "DELETE", undefined, "clear")}
              disabled={busy !== null}
              className="min-h-11 px-2 text-sm text-muted hover:text-fg disabled:opacity-50"
            >
              {busy === "clear" ? "Quitando…" : "Quitar"}
            </button>
          </div>
        )}
      </div>

      <p className="mt-3 font-heading text-2xl font-extrabold first-letter:uppercase">
        <SessionDate iso={session.at} long />
      </p>
      {session.place && (
        <p className="mt-1 flex items-center gap-2 text-sm text-muted">
          <MapPin size={14} className="shrink-0" aria-hidden="true" />
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
              Abrir el enlace de la partida <ExternalLink size={12} aria-hidden="true" />
            </a>
          ) : (
            <span className="text-fg">{session.place}</span>
          )}
        </p>
      )}
      {session.note && <p className="mt-2 text-sm">{session.note}</p>}

      {/* Asistencia */}
      <div className="mt-4 border-t border-line pt-4">
        <p id={`${uid}-rsvp`} className="mb-2 text-sm font-semibold">¿Vienes?</p>
        <div role="group" aria-labelledby={`${uid}-rsvp`} className="flex flex-wrap gap-2">
          {RSVP_ANSWERS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={mine === a}
              disabled={busy !== null}
              onClick={() => call(`/api/campaigns/${campaignId}/session/rsvp`, "PUT", { answer: a, at: session.at }, a)}
              className={`flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${
                mine === a ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:border-fg hover:text-fg"
              }`}
            >
              {busy === a && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />}
              {RSVP_LABELS[a]}
            </button>
          ))}
        </div>
        <p role="status" className="mt-2 text-sm text-muted">{notice}</p>
        <dl className="mt-3 grid gap-1 text-sm">
          {RSVP_ANSWERS.map((a) => {
            const who = session.rsvp.filter((r) => r.answer === a);
            if (who.length === 0) return null;
            return (
              <div key={a} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold">{RSVP_LABELS[a]} ({who.length}):</dt>
                <dd className="text-muted">{who.map((r) => nameOf(r.userId)).join(", ")}</dd>
              </div>
            );
          })}
          {pending.length > 0 && (
            <div className="flex flex-wrap gap-x-2">
              <dt className="font-semibold">Sin responder ({pending.length}):</dt>
              <dd className="text-muted">{pending.map((p) => p.displayName).join(", ")}</dd>
            </div>
          )}
        </dl>
        {error && <p role="alert" className="mt-2 text-sm text-brand-soft">{error}</p>}
      </div>
    </section>
  );
}
