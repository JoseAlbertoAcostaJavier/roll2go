import Link from "next/link";
import { Bell, Eye, Newspaper, PenLine } from "lucide-react";
import LocalDate from "@/app/components/ui/LocalDate";
import NewsStatusButton from "@/app/components/admin/NewsStatusButton";
import { badge } from "@/app/components/ui/formStyles";
import type { NewsAdminItem } from "@/lib/shared/news";
import { NEWS_STATUS_LABEL, NOTIFY_STALE_MS } from "@/lib/shared/news";

const statusTone = {
  draft: "",
  published: "border-success/50 text-success",
  archived: "",
} as const;

/* Listado de publicaciones del panel: título, fechas, estado, canales y acciones. Eliminar queda dentro del editor,
   separado de lo frecuente. */
export default function NewsAdminList({ items, now }: { items: NewsAdminItem[]; now: number }) {
  if (!items.length) {
    return (
      <p className="rounded-xl border border-line bg-panel p-6 text-muted">
        Aún no hay publicaciones. Crea la primera: puedes guardarla como borrador antes de publicarla.
      </p>
    );
  }
  return (
    <ul className="grid gap-3">
      {items.map((n) => {
        const log = n.notification;
        // Envío que se quedó a medias (reservado hace rato y sin terminar): se puede reanudar
        const stalled = n.status === "published" && n.notify && !log.sentAt && (!log.startedAt || now - new Date(log.startedAt).getTime() > NOTIFY_STALE_MS);
        return (
          <li key={n.id} className="rounded-xl border border-line bg-panel p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <h3 className="font-heading text-base font-bold text-fg">
                  <Link href={`/admin/announcements/${n.id}`} className="hover:underline">{n.title}</Link>
                </h3>
                <p className="mt-1 text-meta text-muted">
                  Creada el <LocalDate iso={n.createdAt} withTime={false} />
                  {n.publishedAt && <> · publicada el <LocalDate iso={n.publishedAt} withTime={false} /></>}
                  {" "}· editada el <LocalDate iso={n.updatedAt} />
                </p>
              </div>
              <span className={`${badge} ${statusTone[n.status]}`}>{NEWS_STATUS_LABEL[n.status]}</span>
            </div>

            <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted" aria-label="Canales">
              <li className={`flex items-center gap-1.5 ${n.showInNews ? "text-fg" : "line-through decoration-line-strong"}`}>
                <Newspaper size={14} aria-hidden="true" /> Noticias{n.showInNews ? "" : <span className="sr-only"> (no)</span>}
              </li>
              <li className={`flex items-center gap-1.5 ${n.notify ? "text-fg" : "line-through decoration-line-strong"}`}>
                <Bell size={14} aria-hidden="true" /> Notificación
                {!n.notify && <span className="sr-only"> (no)</span>}
                {n.notify && (
                  <span className="text-muted">
                    {log.sentAt
                      ? `· enviada a ${log.sent}`
                      : stalled
                        ? "· sin terminar"
                        : log.startedAt
                          ? "· enviándose"
                          : "· al publicar"}
                  </span>
                )}
              </li>
            </ul>

            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <Link href={`/admin/announcements/${n.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line-strong bg-panel px-3 text-sm font-semibold text-fg hover:border-fg">
                <PenLine size={14} aria-hidden="true" /> Editar
              </Link>
              <Link href={`/news/${n.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-muted hover:bg-surface hover:text-fg">
                <Eye size={14} aria-hidden="true" /> Previsualizar
              </Link>
              {n.status === "draft" && <NewsStatusButton id={n.id} action="publish" />}
              {n.status === "published" && <NewsStatusButton id={n.id} action="archive" />}
              {n.status === "archived" && <NewsStatusButton id={n.id} action="publish" />}
              {stalled && <NewsStatusButton id={n.id} action="resume" label={log.startedAt ? undefined : "Enviar aviso"} />}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
