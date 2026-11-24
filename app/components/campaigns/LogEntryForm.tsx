"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpenText, Globe, LoaderCircle, Lock, NotebookPen } from "lucide-react";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import { errorClass, field, labelClass } from "@/app/components/ui/formStyles";

type Visibility = "public" | "private";
type Kind = "session" | "note";
type Errors = Partial<Record<"title" | "content" | "visibility" | "sessionNumber" | "playedAt" | "relatedSession", string>>;
type SessionOption = { id: string; label: string };

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
const choice = (active: boolean) =>
  `flex cursor-pointer gap-3 rounded-md border p-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
    active ? "border-brand bg-brand/10" : "border-line hover:border-line-strong"
  }`;

/* Entrada del diario: un resumen de sesión (con número y día de juego; pública por defecto, para que la lea el grupo)
   o una nota (privada por defecto: así no se publica nada por descuido). */
export default function LogEntryForm({
  campaignId,
  entryId,
  initial,
  initialKind = "note",
  suggestedNumber = 1,
  sessions = [],
  initialSession = "",
}: {
  campaignId: string;
  entryId?: string; // si existe, se está editando
  initial?: { title: string; content: string; visibility: Visibility; kind: Kind; sessionNumber: number | null; playedAt: string };
  initialKind?: Kind;
  suggestedNumber?: number;
  /** Resúmenes de sesión a los que se puede ligar una nota. */
  sessions?: SessionOption[];
  /** Sesión ya elegida (al editar, o al llegar desde «Añadir nota» de una sesión). */
  initialSession?: string;
}) {
  const router = useRouter();
  const editing = !!entryId;
  const startKind = initial?.kind ?? initialKind;
  const [kind, setKind] = useState<Kind>(startKind);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [content, setContent] = useState(initial?.content ?? "");
  const [visibility, setVisibility] = useState<Visibility>(initial?.visibility ?? (startKind === "session" ? "public" : "private"));
  // Si el usuario no ha tocado la visibilidad, sigue al tipo (resumen → pública, nota → privada)
  const [visTouched, setVisTouched] = useState(editing);
  const [sessionNumber, setSessionNumber] = useState(
    initial?.sessionNumber != null ? String(initial.sessionNumber) : startKind === "session" ? String(suggestedNumber) : "",
  );
  const [relatedSession, setRelatedSession] = useState(sessions.some((o) => o.id === initialSession) ? initialSession : "");
  const [playedAt, setPlayedAt] = useState(initial?.playedAt || (startKind === "session" ? today() : ""));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);

  function changeKind(next: Kind) {
    setKind(next);
    if (!visTouched) setVisibility(next === "session" ? "public" : "private");
    if (next === "session") {
      if (!sessionNumber) setSessionNumber(String(suggestedNumber));
      if (!playedAt) setPlayedAt(today());
    }
  }

  async function handleSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    setFormError("");

    const found: Errors = {};
    if (!title.trim()) found.title = "El título es obligatorio.";
    if (!content.trim()) found.content = "Escribe el contenido.";
    setErrors(found);
    if (Object.keys(found).length > 0) {
      document.getElementById(found.title ? "title" : "content")?.focus();
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        editing ? `/api/campaigns/${campaignId}/log/${entryId}` : `/api/campaigns/${campaignId}/log`,
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: title.trim(),
            content,
            visibility,
            kind,
            sessionNumber: kind === "session" ? sessionNumber : undefined,
            // Mediodía local: el día no cambia al pasar a UTC
            playedAt: kind === "session" && playedAt ? new Date(`${playedAt}T12:00:00`).toISOString() : undefined,
            relatedSession: kind === "note" && relatedSession ? relatedSession : undefined,
          }),
        },
      );
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) setErrors(data.errors);
        else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      // Una nota de una sesión vuelve a esa sesión, donde se lee junto a su resumen
      router.push(
        `/campaigns/${campaignId}/log${
          kind === "session" ? "?v=sessions" : relatedSession ? `?sesion=${relatedSession}` : ""
        }`,
      );
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  const desc = (id: string, err?: string) => (err ? `${id}-error` : undefined);

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <fieldset>
        <legend className={labelClass}>Tipo</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            ["session", "Resumen de sesión", "Lo que pasó en una partida. Se destaca en el resumen de la campaña.", BookOpenText],
            ["note", "Nota", "Apuntes, teorías, cosas que no quieres olvidar.", NotebookPen],
          ] as const).map(([value, name, text, Icon]) => (
            <label key={value} className={choice(kind === value)}>
              <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => changeKind(value)} className="mt-1 accent-brand" />
              <span>
                <span className="flex items-center gap-2 font-semibold"><Icon size={14} aria-hidden="true" /> {name}</span>
                <span className="block text-sm text-muted">{text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {kind === "session" && (
        <div className="grid gap-4 sm:grid-cols-[10rem_14rem]">
          <div>
            <label htmlFor="sessionNumber" className={labelClass}>Número de sesión</label>
            <input
              id="sessionNumber"
              type="number"
              inputMode="numeric"
              min={0}
              max={9999}
              value={sessionNumber}
              onChange={(e) => setSessionNumber(e.target.value)}
              aria-invalid={!!errors.sessionNumber}
              aria-describedby={desc("sessionNumber", errors.sessionNumber)}
              className={field}
            />
            {errors.sessionNumber && <p id="sessionNumber-error" className={errorClass}>{errors.sessionNumber}</p>}
          </div>
          <div>
            <label htmlFor="playedAt" className={labelClass}>Se jugó el</label>
            <input
              id="playedAt"
              type="date"
              value={playedAt}
              max={today()}
              onChange={(e) => setPlayedAt(e.target.value)}
              aria-invalid={!!errors.playedAt}
              aria-describedby={desc("playedAt", errors.playedAt)}
              className={`${field} [color-scheme:dark]`}
            />
            {errors.playedAt && <p id="playedAt-error" className={errorClass}>{errors.playedAt}</p>}
          </div>
        </div>
      )}

      {kind === "note" && sessions.length > 0 && (
        <div>
          <label htmlFor="relatedSession" className={labelClass}>
            Sesión <span className="font-normal text-muted">(opcional)</span>
          </label>
          <select
            id="relatedSession"
            value={relatedSession}
            onChange={(e) => setRelatedSession(e.target.value)}
            aria-invalid={!!errors.relatedSession}
            aria-describedby={`relatedSession-hint${errors.relatedSession ? " relatedSession-error" : ""}`}
            className={field}
          >
            <option value="">Ninguna: es una nota general</option>
            {sessions.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
          <p id="relatedSession-hint" className="mt-1 text-xs text-muted">
            La nota aparecerá junto al resumen de esa sesión.
          </p>
          {errors.relatedSession && <p id="relatedSession-error" className={errorClass}>{errors.relatedSession}</p>}
        </div>
      )}

      <div>
        <label htmlFor="title" className={labelClass}>Título</label>
        <input
          id="title"
          type="text"
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={kind === "session" ? "Por ejemplo: La llegada a Vallaki" : undefined}
          aria-invalid={!!errors.title}
          aria-describedby={desc("title", errors.title)}
          className={field}
        />
        {errors.title && <p id="title-error" className={errorClass}>{errors.title}</p>}
      </div>

      <fieldset>
        <legend className={labelClass}>Quién la ve</legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {([
            ["public", "Todo el grupo", "La ven todos los participantes de la campaña.", Globe],
            ["private", "Solo el DM y yo", "Privada: solo tú y el DM podéis verla.", Lock],
          ] as const).map(([value, name, text, Icon]) => (
            <label key={value} className={choice(visibility === value)}>
              <input
                type="radio"
                name="visibility"
                value={value}
                checked={visibility === value}
                onChange={() => {
                  setVisibility(value);
                  setVisTouched(true);
                }}
                className="mt-1 accent-brand"
              />
              <span>
                <span className="flex items-center gap-2 font-semibold"><Icon size={14} aria-hidden="true" /> {name}</span>
                <span className="block text-sm text-muted">{text}</span>
              </span>
            </label>
          ))}
        </div>
        {errors.visibility && <p className={errorClass}>{errors.visibility}</p>}
      </fieldset>

      <div>
        <label htmlFor="content" className={labelClass}>{kind === "session" ? "Qué pasó" : "Contenido"}</label>
        <BbcodeEditor id="content" value={content} onChange={setContent} maxLength={50000} />
        {errors.content && <p id="content-error" className={errorClass}>{errors.content}</p>}
      </div>

      {formError && <p className="text-sm text-brand-soft" role="alert">{formError}</p>}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={loading}
          className="flex min-h-11 items-center gap-2 rounded-md bg-brand px-6 py-2.5 font-heading font-bold text-white transition-colors enabled:hover:bg-brand-hover disabled:opacity-50"
        >
          {loading && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
          {editing ? "Guardar cambios" : kind === "session" ? "Publicar resumen" : "Guardar nota"}
        </button>
        <Link href={`/campaigns/${campaignId}/log`} className="inline-flex min-h-11 items-center text-sm text-muted hover:text-fg">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
