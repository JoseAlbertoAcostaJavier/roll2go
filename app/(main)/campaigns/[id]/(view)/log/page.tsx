import Link from "next/link";
import { ChevronLeft, Globe, Link2, Lock, NotebookPen, Pencil, Plus } from "lucide-react";
import Bbcode from "@/app/components/ui/Bbcode";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { listLogEntries, type LogView } from "@/lib/server/campaigns/queries";
import LocalDate from "@/app/components/ui/LocalDate";
import UserLink from "@/app/components/ui/UserLink";
import { first, pageFrom } from "@/lib/utils/utils";
import Pagination from "@/app/components/ui/Pagination";
import { primaryButton } from "@/app/components/ui/formStyles";

const VIEWS: [LogView, string][] = [
  ["all", "Todo"],
  ["sessions", "Sesiones"],
  ["mine", "Mis notas"],
];

export default async function CampaignLogPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { session, campaign, isDm } = await getCampaignAccess(id);

  const v = VIEWS.find(([key]) => key === first(sp.v))?.[0] ?? "all";
  const page = pageFrom(sp.page, 1000);

  // El DM ve todas las notas; un jugador, las públicas y las suyas
  // Con ?sesion=…, solo ese resumen y las notas ligadas a él
  const sessionParam = first(sp.sesion);
  const { pages, entries, authors, sessions, timeline, focused, filtered } =
    await listLogEntries(campaign, session.id, isDm, v, page, sessionParam);
  const sessionById = new Map(timeline.map((t) => [t.id, t]));
  const sessionName = (t: { number: number | null; title: string }) =>
    `${t.number !== null ? `Sesión ${t.number}` : "Sesión"}: ${t.title}`;

  const href = (p: number, viewKey: string) => {
    const q = new URLSearchParams();
    if (filtered && sessionParam) q.set("sesion", sessionParam);
    else if (viewKey !== "all") q.set("v", viewKey);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return `/campaigns/${id}/log${s ? `?${s}` : ""}`;
  };

  return (
    <section aria-labelledby="log-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="log-title" className="font-heading text-xl font-bold">Diario</h2>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/campaigns/${id}/log/new`}
            className="flex min-h-10 items-center gap-2 rounded-md border border-line-strong bg-panel px-4 py-2 text-sm font-bold text-fg transition-colors hover:border-fg"
          >
            <Plus size={14} aria-hidden="true" /> Nueva nota
          </Link>
          <Link href={`/campaigns/${id}/log/new?tipo=sesion`} className={primaryButton}>
            <Plus size={16} aria-hidden="true" /> Resumir sesión
          </Link>
        </div>
      </div>

      <nav aria-label="Filtrar el diario" className="mb-5 flex flex-wrap gap-2">
        {VIEWS.map(([key, label]) => (
          <Link
            key={key}
            href={href(1, key)}
            aria-current={!filtered && v === key ? "true" : undefined}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors ${
              !filtered && v === key ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
            }`}
          >
            {label}
            {key === "sessions" && sessions > 0 && (
              <span className={`text-xs font-bold ${v === key ? "text-brand-soft" : "text-muted"}`}>{sessions}</span>
            )}
          </Link>
        ))}
      </nav>

      <div className={timeline.length > 0 ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_16rem]" : ""}>
      <div className="min-w-0">
      {filtered && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 py-3">
          <div className="min-w-0">
            <Link href={`/campaigns/${id}/log`} className="mb-1 inline-flex min-h-8 items-center gap-1 text-xs text-muted hover:text-fg">
              <ChevronLeft size={14} aria-hidden="true" /> Todo el diario
            </Link>
            <p className="font-heading font-bold">
              {focused ? <>{sessionName(focused)} <span className="font-normal text-muted">· resumen y notas</span></> : "Esa sesión no existe o no puedes verla."}
            </p>
          </div>
          {focused && (
            <Link
              href={`/campaigns/${id}/log/new?sesion=${focused.id}`}
              className="flex min-h-10 items-center gap-2 rounded-md border border-line-strong bg-panel px-4 py-2 text-sm font-bold text-fg transition-colors hover:border-fg"
            >
              <NotebookPen size={14} aria-hidden="true" /> Añadir nota a esta sesión
            </Link>
          )}
        </div>
      )}

      {entries.length === 0 ? (
        filtered ? null : (
        <div className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
          {v === "all" ? (
            <>
              <p className="mb-1 font-semibold text-fg">El diario está vacío</p>
              <p>
                Después de cada partida, escribid un resumen de la sesión para no perder detalle. Las notas privadas solo las
                veis su autor y el DM.
              </p>
            </>
          ) : v === "sessions" ? (
            "Todavía no hay resúmenes de sesión."
          ) : (
            "No has escrito ninguna nota."
          )}
        </div>
        )
      ) : (
        <div className="space-y-4">
          {entries.map((e) => {
            const author = authors.get(String(e.author));
            const mine = String(e.author) === session.id;
            const isPublic = e.visibility === "public";
            const isSession = e.kind === "session";
            const linked = e.relatedSession ? sessionById.get(String(e.relatedSession)) : undefined;
            const notes = isSession ? (sessionById.get(String(e._id))?.notes ?? 0) : 0;
            const edited = new Date(e.updatedAt).getTime() - new Date(e.createdAt).getTime() > 1000;
            return (
              <article
                key={String(e._id)}
                id={`entrada-${e._id}`}
                // Los resúmenes de sesión son la historia de la campaña: destacan sobre las notas sueltas
                className={`scroll-mt-24 rounded-xl border transition-colors target:border-brand ${
                  isSession ? "border-line-strong border-l-4 border-l-brand-soft/70 bg-panel p-5 sm:p-6" : "border-line bg-surface p-4 sm:p-5"
                }`}
              >
                <header className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    {isSession && (
                      <p className="mb-1 text-sm font-semibold text-brand-soft">
                        {typeof e.sessionNumber === "number" ? `Sesión ${e.sessionNumber}` : "Resumen de sesión"}
                        {e.playedAt && (
                          <span className="font-normal text-muted"> · jugada el <LocalDate iso={new Date(e.playedAt).toISOString()} withTime={false} /></span>
                        )}
                      </p>
                    )}
                    <h3 className="break-words font-heading text-lg font-bold">{e.title}</h3>
                    {!isSession && linked && !filtered && (
                      <Link
                        href={`/campaigns/${id}/log?sesion=${linked.id}`}
                        className="mt-1 inline-flex min-h-8 items-center gap-1.5 text-xs font-semibold text-brand-soft hover:underline"
                      >
                        <Link2 size={12} aria-hidden="true" /> {sessionName(linked)}
                      </Link>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      {author ? <UserLink user={author} size={20} /> : <span>Participante eliminado</span>}
                      <span aria-hidden="true">·</span>
                      <LocalDate iso={new Date(e.createdAt).toISOString()} />
                      {edited && <span>· editada</span>}
                    </div>
                  </div>
                  <span
                    title={isPublic ? "La ven todos los participantes" : "Solo la ven su autor y el DM"}
                    className="flex items-center gap-1 rounded-full border border-line px-3 py-1 text-xs text-muted"
                  >
                    {isPublic ? <Globe size={12} aria-hidden="true" /> : <Lock size={12} aria-hidden="true" />}
                    {isPublic ? "Pública" : mine ? (isDm ? "Privada · solo tú" : "Privada · tú y el DM") : "Privada · su autor y tú"}
                    <span className="sr-only">: {isPublic ? "la ven todos los participantes" : "solo la ven su autor y el DM"}</span>
                  </span>
                </header>

                <Bbcode source={e.content} className="text-sm" variant="user" />

                {(mine || isDm || isSession) && (
                  <footer className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-3">
                    {/* Un resumen reúne las notas de su sesión */}
                    {isSession && !filtered && (
                      <Link
                        href={`/campaigns/${id}/log?sesion=${e._id}`}
                        className="-my-2.5 inline-flex min-h-10 items-center gap-1 py-2.5 text-sm font-semibold text-fg hover:underline"
                      >
                        <NotebookPen size={14} aria-hidden="true" />
                        {notes === 0 ? "Sin notas" : notes === 1 ? "1 nota" : `${notes} notas`}
                      </Link>
                    )}
                    {isSession && (
                      <Link
                        href={`/campaigns/${id}/log/new?sesion=${e._id}`}
                        className="-my-2.5 inline-flex min-h-10 items-center gap-1 py-2.5 text-sm text-muted hover:text-fg"
                      >
                        <Plus size={14} aria-hidden="true" /> Añadir nota
                      </Link>
                    )}
                    {mine && (
                      <Link
                        href={`/campaigns/${id}/log/${e._id}/edit`}
                        className="-my-2.5 inline-flex min-h-10 items-center gap-1 py-2.5 text-sm text-muted hover:text-fg"
                      >
                        <Pencil size={14} aria-hidden="true" /> Editar
                      </Link>
                    )}
                    {(mine || isDm) && <ConfirmAction
                      url={`/api/campaigns/${id}/log/${e._id}`}
                      // El DM puede retirar notas ajenas (moderación): se dice así y se confirma aparte
                      label={mine ? "Borrar" : "Borrar como DM"}
                      question={mine ? "¿Borrar esta nota?" : "¿Borrar la nota de otro participante? Su autor la perderá."}
                      confirmLabel="Sí, borrar"
                      tone="danger"
                    />}
                  </footer>
                )}
              </article>
            );
          })}
        </div>
      )}

      <Pagination
        page={page}
        pages={pages}
        href={(n) => href(n, v)}
        prevLabel={v === "sessions" ? "Sesiones más recientes" : "Más recientes"}
        nextLabel={v === "sessions" ? "Sesiones anteriores" : "Más antiguas"}
      />
      </div>

      {timeline.length > 0 && (
        <aside aria-labelledby="timeline-title" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <h3 id="timeline-title" className="mb-3 font-heading font-bold">Cronología</h3>
          <ol className="relative space-y-1 border-l-2 border-line pl-4">
            {timeline.map((t) => (
              <li key={t.id} className="relative">
                <span className="absolute -left-[1.4rem] top-3.5 h-2.5 w-2.5 rounded-full border-2 border-brand-soft bg-surface" aria-hidden="true" />
                {/* Cada sesión abre su resumen junto con las notas ligadas: «¿qué pasó en la sesión 3?» */}
                <Link
                  href={`/campaigns/${id}/log?sesion=${t.id}`}
                  aria-current={focused?.id === t.id ? "page" : undefined}
                  className="block rounded-md px-2 py-1.5 transition-colors hover:bg-panel aria-[current=page]:bg-panel"
                >
                  <span className="block text-xs font-semibold text-brand-soft">
                    {t.number !== null ? `Sesión ${t.number}` : "Sesión"} · <LocalDate iso={t.playedAt} withTime={false} />
                  </span>
                  <span className="block truncate text-sm text-fg">{t.title}</span>
                  {t.notes > 0 && (
                    <span className="block text-xs text-muted">{t.notes === 1 ? "1 nota" : `${t.notes} notas`}</span>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        </aside>
      )}
      </div>
    </section>
  );
}
