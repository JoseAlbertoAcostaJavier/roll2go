"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell, Eye, LoaderCircle, Newspaper } from "lucide-react";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import LocalDate from "@/app/components/ui/LocalDate";
import NewsCard from "@/app/components/news/NewsCard";
import NewsStatusButton from "@/app/components/admin/NewsStatusButton";
import { ImagePicker } from "@/app/components/campaigns/CampaignForm";
import { badge, card, cardTitle, field, labelClass, primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import type { NewsAdminItem, NotifyOutcome } from "@/lib/shared/news";
import {
  COVER_FOCUS,
  COVER_FOCUS_LABEL,
  NEWS_BODY_MAX,
  NEWS_COVER_MAX,
  NEWS_STATUS_LABEL,
  NEWS_SUMMARY_MAX,
  NEWS_TITLE_MAX,
  newsExcerpt,
  type CoverFocus,
  type NewsErrors,
} from "@/lib/shared/news";

const errorText = "mt-1 text-xs font-semibold text-brand-soft";
const LEAVE = "Tienes cambios sin guardar. ¿Salir sin guardarlos?";

/* Aviso al salir con cambios sin guardar: al cerrar o recargar la pestaña (beforeunload) y al pulsar cualquier enlace
   de la página, menú incluido (se intercepta el clic antes de que lo procese el router). */
function useLeaveWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement) || a.target === "_blank" || e.defaultPrevented) return;
      if (a.href === window.location.href || a.href.startsWith(`${window.location.href}#`)) return;
      if (!window.confirm(LEAVE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", unload);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("beforeunload", unload);
      document.removeEventListener("click", click, true);
    };
  }, [dirty]);
}

function outcomeText(o: NotifyOutcome | undefined) {
  if (!o) return "";
  if ("sent" in o) return ` Aviso enviado a ${o.sent} ${o.sent === 1 ? "usuario" : "usuarios"}.`;
  if (o.skipped === "in-progress") return " El aviso ya se está enviando.";
  return "";
}

/* Editor de una publicación oficial: título, contenido en BBCode (el editor del foro y del diario), resumen, portada
   con su vista previa en tarjeta y los dos canales. Sin `initial`, crea una nueva. */
export default function NewsEditor({
  initial,
  notice = "",
  today,
}: {
  initial?: NewsAdminItem;
  notice?: string;
  /** Fecha de la tarjeta de vista previa si aún no se ha publicado (la da el servidor: igual al hidratar). */
  today: string;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(initial?.title ?? "");
  const [body, setBody] = useState(initial?.body ?? "");
  const [summary, setSummary] = useState(initial?.summary ?? "");
  const [showInNews, setShowInNews] = useState(initial?.showInNews ?? true);
  const [notify, setNotify] = useState(initial?.notify ?? false);
  const [coverFocus, setCoverFocus] = useState<CoverFocus>(initial?.coverFocus ?? "center");
  const [cover, setCover] = useState<File | null>(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [coverPreview, setCoverPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<NewsErrors>({});
  const [formError, setFormError] = useState("");
  const [saved, setSaved] = useState(notice);
  // Tras guardar, el selector de portada se monta de nuevo con la imagen ya guardada
  const [rev, setRev] = useState(0);
  const [loading, setLoading] = useState<"" | "draft" | "publish" | "save">("");
  const [dirty, setDirty] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useLeaveWarning(dirty);

  const status = initial?.status ?? "draft";
  const log = initial?.notification;
  const notifyLocked = !!(log?.sentAt || log?.startedAt);
  const touch = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setDirty(true);
    setSaved("");
  };

  // Vista previa de la portada nueva en la tarjeta: se crea al elegirla y se libera al cambiarla o al salir
  const previewRef = useRef<string | null>(null);
  function pickCover(f: File | null) {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = f ? URL.createObjectURL(f) : null;
    setCoverPreview(previewRef.current);
    setCover(f);
  }
  useEffect(() => () => {
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
  }, []);

  const autoExcerpt = useMemo(() => newsExcerpt(body, ""), [body]);
  const previewCard = {
    id: initial?.id ?? "nueva",
    title: title.trim() || "Título de la publicación",
    excerpt: newsExcerpt(body, summary) || "El resumen o el principio del contenido aparecerá aquí.",
    coverUrl: coverPreview ?? (removeCover ? null : (initial?.coverUrl ?? null)),
    coverFocus,
    publishedAt: initial?.publishedAt ?? today,
  };

  async function submit(intent: "draft" | "publish" | "save") {
    setLoading(intent);
    setErrors({});
    setFormError("");
    setSaved("");
    const form = new FormData();
    form.set("intent", intent);
    form.set("title", title);
    form.set("body", body);
    form.set("summary", summary);
    form.set("showInNews", String(showInNews));
    form.set("notify", String(notify));
    form.set("coverFocus", coverFocus);
    if (cover) form.set("cover", cover);
    if (removeCover) form.set("removeCover", "true");
    try {
      const res = await fetch(initial ? `/api/admin/news/${initial.id}` : "/api/admin/news", {
        method: initial ? "PATCH" : "POST",
        body: form,
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        if (data?.errors) {
          setErrors(data.errors);
          // El foco va al primer campo con error
          const first = ["title", "body", "summary", "cover", "channels"].find((k) => data.errors[k]);
          requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus());
        } else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      setDirty(false);
      pickCover(null);
      setRemoveCover(false);
      setRev((r) => r + 1);
      const what = data.status === "published" ? (intent === "publish" ? "Publicada." : "Cambios guardados.") : "Borrador guardado.";
      setSaved(what + outcomeText(data.notified));
      if (!initial) {
        const sent = data.notified && "sent" in data.notified ? `&avisados=${data.notified.sent}` : "";
        router.replace(`/admin/announcements/${data.id}?creada=${data.status === "published" ? "publicada" : "borrador"}${sent}`);
        return;
      }
      router.refresh();
    } catch {
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading("");
    }
  }

  // Qué pasará al publicar, en una frase (los dos canales son independientes)
  const consequence = notifyLocked
    ? showInNews
      ? "Aparece en Noticias. El aviso ya se envió y no se repetirá."
      : "No aparece en Noticias. El aviso ya se envió y no se repetirá."
    : showInNews && notify
      ? "Al publicar, aparecerá en Noticias y cada usuario recibirá una notificación."
      : showInNews
        ? "Al publicar, aparecerá en Noticias. No se enviará ninguna notificación."
        : notify
          ? "Al publicar, solo se enviará la notificación: no aparecerá en Noticias ni la verán los visitantes."
          : "Elige al menos un canal para poder publicar.";

  const busy = loading !== "";
  const check = "mt-1 size-4 shrink-0 accent-brand";

  return (
    <form
      ref={formRef}
      onSubmit={(e) => {
        e.preventDefault();
        submit(status === "draft" ? "publish" : "save");
      }}
      className="grid gap-6"
      noValidate
    >
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
        <span className={badge}>{NEWS_STATUS_LABEL[status]}</span>
        {initial && (
          <span>
            Creada el <LocalDate iso={initial.createdAt} withTime={false} />
            {initial.publishedAt && (
              <>
                {" "}· publicada el <LocalDate iso={initial.publishedAt} withTime={false} />
              </>
            )}
          </span>
        )}
        {initial && (
          <Link href={`/news/${initial.id}`} target="_blank" className="ml-auto inline-flex min-h-10 items-center gap-1.5 font-semibold text-brand-soft hover:underline">
            <Eye size={15} aria-hidden="true" /> Vista previa{dirty ? " (lo guardado)" : ""}
          </Link>
        )}
      </div>

      <section className={card} aria-labelledby="sec-content">
        <h2 id="sec-content" className={cardTitle}>Contenido</h2>
        <label htmlFor="news-title" className={labelClass}>Título de la publicación</label>
        <input
          id="news-title"
          data-field="title"
          value={title}
          maxLength={NEWS_TITLE_MAX}
          onChange={(e) => touch(setTitle)(e.target.value)}
          placeholder="Mejoras en el creador de personajes"
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "news-title-error" : undefined}
          className={field}
          required
        />
        {errors.title && <p id="news-title-error" className={errorText}>{errors.title}</p>}

        <div className="mt-5" data-field="body" tabIndex={-1}>
          <label htmlFor="news-body" className={labelClass}>Contenido</label>
          <BbcodeEditor
            id="news-body"
            value={body}
            onChange={touch(setBody)}
            maxLength={NEWS_BODY_MAX}
            rows={14}
            placeholder="Cuenta la novedad: qué cambia, a quién afecta y dónde encontrarla."
          />
          {errors.body && <p className={errorText}>{errors.body}</p>}
        </div>

        <div className="mt-5">
          <label htmlFor="news-summary" className={labelClass}>
            Resumen <span className="font-normal text-muted">(opcional)</span>
          </label>
          <textarea
            id="news-summary"
            data-field="summary"
            rows={2}
            value={summary}
            maxLength={NEWS_SUMMARY_MAX}
            onChange={(e) => touch(setSummary)(e.target.value)}
            aria-describedby="news-summary-hint"
            className={field}
          />
          <div className="mt-1 flex justify-between gap-4 text-xs text-muted">
            <p id="news-summary-hint">
              {summary.trim()
                ? "Se muestra en la tarjeta del carrusel."
                : autoExcerpt
                  ? "Vacío: la tarjeta usará el principio del contenido, sin formato."
                  : "Vacío: la tarjeta usará el principio del contenido."}
            </p>
            <span aria-hidden="true">{summary.length}/{NEWS_SUMMARY_MAX}</span>
          </div>
          {errors.summary && <p className={errorText}>{errors.summary}</p>}
        </div>
      </section>

      <section className={card} aria-labelledby="sec-cover">
        <h2 id="sec-cover" className={cardTitle}>Portada</h2>
        <div className="grid gap-6 lg:grid-cols-[1fr_20rem]">
          <div data-field="cover" tabIndex={-1}>
            <ImagePicker
              key={rev}
              id="news-cover"
              label="Imagen de portada (opcional)"
              hint={`Panorámica 16:9 (por ejemplo, 1600 × 900). PNG, JPG o WebP de hasta ${NEWS_COVER_MAX / 1024 / 1024} MB. Sin portada, la tarjeta usa la presentación de Roll2Go.`}
              maxMB={NEWS_COVER_MAX / 1024 / 1024}
              previewClass="aspect-video w-40 sm:w-56"
              currentUrl={initial?.coverUrl}
              onFile={(f) => {
                pickCover(f);
                setDirty(true);
              }}
              onRemove={(r) => {
                setRemoveCover(r);
                setDirty(true);
              }}
              error={errors.cover}
            />
            <fieldset className="mt-5">
              <legend className={labelClass}>Encuadre en la tarjeta</legend>
              <div className="flex flex-wrap gap-2">
                {COVER_FOCUS.map((f) => (
                  <label key={f} className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-focus-visible:outline-2 has-focus-visible:outline-brand-soft ${coverFocus === f ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:text-fg"}`}>
                    <input type="radio" name="coverFocus" value={f} checked={coverFocus === f} onChange={() => touch(setCoverFocus)(f)} className="sr-only" />
                    {COVER_FOCUS_LABEL[f]}
                  </label>
                ))}
              </div>
              <p className="mt-1 text-xs text-muted">Qué parte de la imagen se ve si no cabe entera en la tarjeta.</p>
            </fieldset>
          </div>
          <div>
            <p className={labelClass} id="card-preview-label">Así se verá en Noticias</p>
            <div aria-labelledby="card-preview-label" role="group" inert className="pointer-events-none">
              <NewsCard news={previewCard} href={null} />
            </div>
          </div>
        </div>
      </section>

      <fieldset className={card} data-field="channels" tabIndex={-1} aria-describedby="channels-consequence">
        <legend className="sr-only">Dónde se publica</legend>
        <h2 className={cardTitle} aria-hidden="true">Dónde se publica</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-soft ${showInNews ? "border-line-strong bg-panel-raised" : "border-line"}`}>
            <input type="checkbox" checked={showInNews} onChange={(e) => touch(setShowInNews)(e.target.checked)} className={check} />
            <span>
              <span className="flex items-center gap-2 font-semibold text-fg"><Newspaper size={16} aria-hidden="true" /> Mostrar en Noticias y actualizaciones</span>
              <span className="mt-1 block text-sm text-muted">Pública: aparece en el carrusel del Inicio y en la página de noticias. La puede leer cualquiera, también sin cuenta.</span>
            </span>
          </label>
          <label className={`flex gap-3 rounded-lg border p-4 transition-colors has-focus-visible:outline-2 has-focus-visible:outline-brand-soft ${notifyLocked ? "cursor-default" : "cursor-pointer"} ${notify ? "border-line-strong bg-panel-raised" : "border-line"}`}>
            <input type="checkbox" checked={notify} disabled={notifyLocked} onChange={(e) => touch(setNotify)(e.target.checked)} className={check} />
            <span>
              <span className="flex items-center gap-2 font-semibold text-fg"><Bell size={16} aria-hidden="true" /> Enviar notificación a los usuarios</span>
              <span className="mt-1 block text-sm text-muted">
                {log?.sentAt ? (
                  <>Enviada el <LocalDate iso={log.sentAt} /> a {log.sent} {log.sent === 1 ? "usuario" : "usuarios"}. Editarla no vuelve a avisar.</>
                ) : log?.startedAt ? (
                  "El envío no terminó. Reanúdalo desde el listado: no se repetirá a quien ya lo tiene."
                ) : (
                  "Interna: al publicar, cada usuario verificado recibe un aviso en la campana que enlaza aquí. Se envía una sola vez; editarla después no vuelve a avisar."
                )}
              </span>
            </span>
          </label>
        </div>
        <p id="channels-consequence" className={`mt-3 text-sm ${!showInNews && !notify ? "text-warning" : "text-muted"}`}>{consequence}</p>
        {errors.channels && <p className={errorText}>{errors.channels}</p>}
      </fieldset>

      <div className="flex flex-wrap items-center gap-3">
        {status === "draft" ? (
          <>
            <button type="submit" disabled={busy} className={primaryButton}>
              {loading === "publish" && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
              {loading === "publish" ? "Publicando…" : "Publicar"}
            </button>
            <button type="button" disabled={busy} onClick={() => submit("draft")} className={secondaryButton}>
              {loading === "draft" && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
              Guardar borrador
            </button>
          </>
        ) : (
          <button type="submit" disabled={busy} className={primaryButton}>
            {loading === "save" && <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />}
            {loading === "save" ? "Guardando…" : "Guardar cambios"}
          </button>
        )}
        {initial && status !== "draft" && !dirty && (
          <NewsStatusButton id={initial.id} action={status === "published" ? "archive" : "publish"} />
        )}
        <Link href="/admin/announcements" className="inline-flex min-h-11 items-center px-2 text-sm text-muted hover:text-fg">
          Volver al listado
        </Link>
        <span className="ml-auto text-sm" role="status">
          {saved ? <span className="text-success">{saved}</span> : dirty && !busy ? <span className="text-xs text-muted">Cambios sin guardar</span> : null}
        </span>
        {formError && <p className="w-full text-sm text-danger" role="alert">{formError}</p>}
      </div>

      {initial && (
        <section aria-labelledby="sec-danger" className="mt-4 rounded-xl border border-line p-5">
          <h2 id="sec-danger" className="font-heading text-base font-bold">Eliminar la publicación</h2>
          <p className="mt-1 text-sm text-muted">
            Se borran la publicación, su portada y las notificaciones que la anunciaban. No se puede deshacer; para quitarla
            solo del Inicio, retírala del listado público.
          </p>
          <div className="mt-3">
            <ConfirmAction
              url={`/api/admin/news/${initial.id}`}
              label="Eliminar publicación"
              question="¿Eliminarla para siempre?"
              confirmLabel="Sí, eliminar"
              redirectTo="/admin/announcements"
              tone="danger"
            />
          </div>
        </section>
      )}
    </form>
  );
}
