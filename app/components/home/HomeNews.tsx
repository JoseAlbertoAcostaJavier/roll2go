"use client";

import Link from "next/link";
import { Megaphone } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import type { NotificationData } from "@/app/components/notifications/NotificationItem";
import { timeAgo } from "@/lib/utils/timeAgo";

/* Las últimas notificaciones en Inicio: cada una lleva a su sitio y, si no estaba leída, se marca al abrirla (como en
   la campana). Para responder solicitudes o borrar avisos está la página de notificaciones. */
export default function HomeNews({ items }: { items: NotificationData[] }) {
  function markRead(item: NotificationData) {
    if (item.read) return;
    fetch("/api/notifications/read", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id }),
    })
      .then(() => window.dispatchEvent(new Event("notifications:changed")))
      .catch(() => {});
  }

  return (
    <ul className="-mx-2 space-y-0.5">
      {items.map((n) => (
        <li key={n.id}>
          <Link
            href={n.href}
            onClick={() => markRead(n)}
            className="flex min-h-11 items-start gap-3 rounded-md px-2 py-2 transition-colors hover:bg-panel"
          >
            {n.actor ? (
              <Avatar url={n.actor.avatarUrl} size={28} />
            ) : (
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-panel text-muted">
                <Megaphone size={14} aria-hidden="true" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className={`block text-sm ${n.read ? "text-muted" : "text-fg"}`}>{n.text}</span>
              {/* El «hace X» depende del reloj: puede cambiar entre el servidor y el navegador */}
              <time dateTime={n.createdAt} suppressHydrationWarning className="block text-meta text-muted">{timeAgo(n.createdAt)}</time>
            </span>
            {!n.read && (
              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-soft">
                <span className="sr-only">Sin leer</span>
              </span>
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
