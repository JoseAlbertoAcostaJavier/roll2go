"use client";

import { useEffect, useRef, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquarePlus } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";

export type ConversationSummary = {
  pair: string; username: string; displayName: string; avatarUrl: string | null;
  mine: boolean; preview: string; unread: number; at: string;
};

// Hora si es de hoy, «Ayer», el día de la semana esta semana o la fecha corta; en la zona horaria del navegador
function when(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(now) - day(d)) / 86_400_000);
  if (diff === 0) return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  if (diff === 1) return "Ayer";
  if (diff < 7) return d.toLocaleDateString("es-ES", { weekday: "short" });
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

/* Mensajes en dos paneles: la lista de conversaciones a la izquierda y la abierta a la derecha (`children`). En móvil,
   una cosa cada vez: en /messages se ve la lista y en /messages/[usuario], la conversación. La lista se refresca cuando
   una conversación avisa de un cambio (mensaje nuevo, leídos). Ocupa la altura de la ventana bajo el Navbar, así que
   cada panel desplaza su propio contenido. */
export default function MessagesShell({ conversations, total, children }: {
  conversations: ConversationSummary[];
  total: number;
  children: ReactNode;
}) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const open = pathname.startsWith("/messages/") ? decodeURIComponent(pathname.slice("/messages/".length)) : null;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const refresh = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };
    window.addEventListener("notifications:changed", refresh);
    return () => {
      clearTimeout(timer.current);
      window.removeEventListener("notifications:changed", refresh);
    };
  }, [router]);

  return (
    <div data-messages-shell className="mx-auto grid h-[calc(100dvh-4rem)] max-w-app md:grid-cols-[20rem_minmax(0,1fr)] md:gap-4 md:px-5 md:py-5">
      <aside
        aria-label="Conversaciones"
        className={`min-h-0 flex-col overflow-hidden border-line bg-panel md:flex md:rounded-xl md:border ${open ? "hidden" : "flex"}`}
      >
        <header className="flex items-center justify-between gap-2 border-b border-line px-4 py-3.5">
          <h1 className="font-heading text-xl font-extrabold text-fg">Mensajes</h1>
          <Link
            href="/social"
            title="Escribir a un amigo"
            aria-label="Escribir a un amigo"
            className="flex size-9 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-fg"
          >
            <MessageSquarePlus size={18} aria-hidden="true" />
          </Link>
        </header>
        {total === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center">
            <p className="font-heading font-bold text-fg">Aún no tienes conversaciones</p>
            <p className="text-sm text-muted">Escribe a un amigo desde su perfil o desde Social.</p>
            <Link href="/social" className="mt-1 text-sm font-semibold text-brand-soft hover:underline">Ir a Social</Link>
          </div>
        ) : (
          <ul className="min-h-0 flex-1 overflow-y-auto py-1">
            {conversations.map((c) => {
              const current = open?.toLowerCase() === c.username.toLowerCase();
              return (
                <li key={c.pair}>
                  <Link
                    href={`/messages/${c.username}`}
                    aria-current={current ? "page" : undefined}
                    className={`relative flex items-center gap-3 px-4 py-3 transition-colors ${
                      current ? "bg-surface" : "hover:bg-surface/60"
                    }`}
                  >
                    {current && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-1 rounded-r-full bg-brand" />}
                    <Avatar url={c.avatarUrl} size={44} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className={`truncate ${c.unread ? "font-bold text-fg" : "font-semibold text-fg"}`}>{c.displayName}</span>
                        <span suppressHydrationWarning className={`shrink-0 text-xs ${c.unread ? "font-semibold text-brand-soft" : "text-muted"}`}>{when(c.at)}</span>
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className={`truncate text-sm ${c.unread ? "font-semibold text-fg" : "text-muted"}`}>
                          {c.mine ? "Tú: " : ""}{c.preview}
                        </span>
                        {c.unread > 0 && (
                          <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                            {c.unread}
                            <span className="sr-only"> sin leer</span>
                          </span>
                        )}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </aside>

      <section className={`min-h-0 flex-col overflow-hidden border-line bg-panel md:flex md:rounded-xl md:border ${open ? "flex" : "hidden"}`}>
        {children}
      </section>
    </div>
  );
}
