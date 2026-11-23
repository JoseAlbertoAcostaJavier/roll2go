import Link from "next/link";
import { Globe, Lock, Pencil, Plus } from "lucide-react";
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
  const { pages, entries, authors, sessions } = await listLogEntries(campaign, session.id, isDm, v, page);

  const href = (p: number, viewKey: string) => {
    const q = new URLSearchParams();
    if (viewKey !== "all") q.set("v", viewKey);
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
            aria-current={v === key ? "true" : undefined}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold transition-colors ${
              v === key ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
            }`}
          >
            {label}
            {key === "sessions" && sessions > 0 && (
              <span className={`text-xs font-bold ${v === key ? "text-brand-soft" : "text-muted"}`}>{sessions}</span>
            )}
          </Link>
        ))}
      </nav>

      {entries.length === 0 ? (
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
      ) : (
        <div className="space-y-4">
          {entries.map((e) => {
            const author = authors.get(String(e.author));
            const mine = String(e.author) === session.id;
            const isPublic = e.visibility === "public";
            const isSession = e.kind === "session";
            const edited = new Date(e.updatedAt).getTime() - new Date(e.createdAt).getTime() > 1000;
            return (
              <article key={String(e._id)} id={`entrada-${e._id}`} className="scroll-mt-24 rounded-xl border border-line bg-surface p-5">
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

                <Bbcode source={e.content} className="text-sm" />

                {(mine || isDm) && (
                  <footer className="mt-4 flex flex-wrap items-center gap-5 border-t border-line pt-3">
                    {mine && (
                      <Link
                        href={`/campaigns/${id}/log/${e._id}/edit`}
                        className="-my-2.5 inline-flex min-h-10 items-center gap-1 py-2.5 text-sm text-muted hover:text-fg"
                      >
                        <Pencil size={14} aria-hidden="true" /> Editar
                      </Link>
                    )}
                    <ConfirmAction
                      url={`/api/campaigns/${id}/log/${e._id}`}
                      label="Borrar"
                      question={mine ? "¿Borrar esta nota?" : "¿Borrar la nota de otro participante?"}
                      confirmLabel="Sí, borrar"
                      tone="danger"
                    />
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
    </section>
  );
}
