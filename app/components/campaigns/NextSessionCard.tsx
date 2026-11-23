"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, CalendarPlus, Check, ExternalLink, LoaderCircle, MapPin, Settings2 } from "lucide-react";
import SessionDate from "@/app/components/campaigns/SessionDate";
import { errorClass, field, labelClass, primaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";
import { MAX_PLACE, MAX_SESSION_NOTE, placeUrl, RSVP_ANSWERS, RSVP_GROUP_LABELS, RSVP_LABELS, type RsvpAnswer } from "@/lib/shared/campaignSession";

type Person = { id: string; displayName: string };
type Session = { at: string; place: string; note: string; rsvp: { userId: string; answer: RsvpAnswer }[] };

// «2026-11-22T17:00:00Z» → «2026-11-22T18:00» en la hora del navegador (para <input type="datetime-local">)
const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/* «Próxima sesión»: la pregunta número uno de cualquier grupo. El DM la fija (día, hora, lugar o enlace y una nota);
   cada jugador responde a «¿Asistirás a la sesión?» (Asistiré / Quizá / No puedo) y todos ven quién viene. Al DM no
   se le pregunta (la convoca él) ni cuenta como «Sin responder»: ve el recuento de su grupo.
   En la campaña, el DM edita o quita la sesión desde la tarjeta; en Inicio solo tiene un acceso a gestionarla en la
   campaña, para que nada de la portada cambie la sesión de todo el grupo por un toque. */
export default function NextSessionCard({
  campaignId,
  session,
  isDm,
  userId,
  people,
  hadSession,
  campaign,
  dmId,
}: {
  campaignId: string;
  session: Session | null;
  isDm: boolean;
  userId: string;
  people: Person[];
  hadSession: boolean;
  /** En Inicio: de qué campaña es la sesión (en la propia campaña no hace falta). */
  campaign?: { id: string; name: string };
  /** El DM de la campaña: queda fuera de la asistencia. */
  dmId?: string;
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
  const [confirmClear, setConfirmClear] = useState(false);
  // La respuesta pulsada se marca al momento; la del servidor llega con el refresco
  const [picked, setPicked] = useState<{ at: string; answer: RsvpAnswer } | null>(null);

  const saved = session?.rsvp.find((r) => r.userId === userId)?.answer ?? null;
  const mine = picked && session && picked.at === session.at ? picked.answer : saved;
  const nameOf = (id: string) => people.find((p) => p.id === id)?.displayName ?? "Alguien";
  // La asistencia es de los jugadores: el DM no aparece (ni una respuesta suya de antes)
  const players = people.filter((p) => p.id !== dmId);
  const rsvp = session ? session.rsvp.filter((r) => r.userId !== dmId) : [];
  const pending = session ? players.filter((p) => !rsvp.some((r) => r.userId === p.id)) : [];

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
      if (RSVP_ANSWERS.includes(key as RsvpAnswer)) setNotice("Respuesta guardada.");
      return true;
    } catch {
      setError("No se pudo conectar con el servidor.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function answer(a: RsvpAnswer) {
    if (!session) return;
    const before = picked;
    setPicked({ at: session.at, answer: a });
    const ok = await call(`/api/campaigns/${campaignId}/session/rsvp`, "PUT", { answer: a, at: session.at }, a);
    if (!ok) setPicked(before);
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
    <div>
      <h2 id={`${uid}-title`} className="flex items-center gap-2 font-heading text-lg font-bold">
        <CalendarClock size={18} className="text-muted" aria-hidden="true" /> Próxima sesión
      </h2>
      {campaign && (
        <p className="mt-0.5 text-sm text-muted">
          en{" "}
          <Link href={`/campaigns/${campaign.id}`} className="font-semibold text-fg underline decoration-line-strong underline-offset-4 hover:decoration-fg">
            {campaign.name}
          </Link>
          {isDm && " · la diriges"}
        </p>
      )}
    </div>
  );

  // En la campaña, «Gestionar sesión» de Inicio lleva hasta aquí
  const anchor = campaign ? undefined : "proxima-sesion";

  // Formulario del DM (fijar o cambiar)
  if (isDm && editing) {
    return (
      <section id={anchor} aria-labelledby={`${uid}-title`} className="rounded-xl border border-line-strong bg-surface p-5">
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
      // Al jugador no le sirve de nada una tarjeta grande vacía: una línea basta
      <section
        id={anchor}
        aria-labelledby={`${uid}-title`}
        className={isDm ? "rounded-xl border border-line bg-panel p-5 sm:p-6" : "rounded-xl border border-line px-5 py-4"}
      >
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
    <section id={anchor} aria-labelledby={`${uid}-title`} className="rounded-xl border border-line-strong bg-surface p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        {heading}
        {isDm && campaign && (
          <Link
            href={`/campaigns/${campaign.id}#proxima-sesion`}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-2 text-sm font-semibold text-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
          >
            <Settings2 size={14} aria-hidden="true" /> Gestionar sesión
          </Link>
        )}
        {isDm && !campaign && !confirmClear && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={editSession} className={`${secondaryButtonSm} min-h-11`}>Editar sesión</button>
            <button
              type="button"
              onClick={() => setConfirmClear(true)}
              disabled={busy !== null}
              className="min-h-11 px-2 text-sm text-muted hover:text-fg disabled:opacity-50"
            >
              Quitar sesión
            </button>
          </div>
        )}
      </div>
      {isDm && !campaign && confirmClear && (
        <div role="group" aria-label="Quitar la sesión" className="mt-3 flex flex-wrap items-center gap-2 rounded-md border border-line bg-panel p-3 text-sm">
          <span className="mr-auto text-fg">¿Quitar esta sesión de la campaña? El grupo dejará de verla y se borran sus respuestas.</span>
          <button type="button" onClick={() => setConfirmClear(false)} disabled={busy !== null} className="min-h-10 px-2 font-semibold text-muted hover:text-fg">
            Cancelar
          </button>
          <button
            type="button"
            onClick={async () => { if (await call(`/api/campaigns/${campaignId}/session`, "DELETE", undefined, "clear")) setConfirmClear(false); }}
            disabled={busy !== null}
            className={`${secondaryButtonSm} min-h-10`}
          >
            {busy === "clear" && <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />} Sí, quitar
          </button>
        </div>
      )}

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
        {isDm ? (
          <>
            <p className="text-base font-semibold text-fg">Asistencia del grupo</p>
            {players.length === 0 && <p className="mt-1 text-sm text-muted">Aún no hay jugadores en la campaña.</p>}
          </>
        ) : (
        <>
        <div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <p id={`${uid}-rsvp`} className="text-base font-semibold text-fg">¿Asistirás a la sesión?</p>
          {/* Sin respuesta, se destaca: es lo que el grupo espera de ti */}
          {mine === null ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft">
              <span aria-hidden="true" className="size-2 rounded-full bg-brand-soft" /> Aún no has respondido
            </span>
          ) : (
            <span className="text-sm text-muted">
              Tu respuesta: <strong className="font-semibold text-fg">{RSVP_LABELS[mine]}</strong> · puedes cambiarla
            </span>
          )}
        </div>
        <div role="group" aria-labelledby={`${uid}-rsvp`} className="flex flex-wrap gap-2">
          {RSVP_ANSWERS.map((a) => (
            <button
              key={a}
              type="button"
              aria-pressed={mine === a}
              disabled={busy !== null}
              onClick={() => answer(a)}
              className={`flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${
                mine === a ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:border-fg hover:text-fg"
              }`}
            >
              {busy === a ? (
                <LoaderCircle size={14} className="animate-spin" aria-hidden="true" />
              ) : (
                mine === a && <Check size={14} className="text-brand-soft" aria-hidden="true" />
              )}
              {RSVP_LABELS[a]}
            </button>
          ))}
        </div>
        <p role="status" className="mt-2 min-h-5 text-sm text-muted">{notice}</p>
        </>
        )}
        <dl className="mt-3 grid gap-1 text-sm">
          {RSVP_ANSWERS.map((a) => {
            const who = rsvp.filter((r) => r.answer === a);
            if (who.length === 0) return null;
            return (
              <div key={a} className="flex flex-wrap gap-x-2">
                <dt className="font-semibold">{RSVP_GROUP_LABELS[a]} ({who.length}):</dt>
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
