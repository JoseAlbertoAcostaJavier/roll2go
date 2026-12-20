"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import NotificationItem, { type NotificationData } from "@/app/components/notifications/NotificationItem";
import useDismiss from "@/app/components/ui/useDismiss";

const json = { "Content-Type": "application/json" };

export default function NotificationBell({ initialUnread }: { initialUnread: number }) {
  const router = useRouter();
  const [unread, setUnread] = useState(initialUnread);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationData[] | null>(null);
  const [error, setError] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications?limit=10", { cache: "no-store" });
      if (!res.ok) return setError("No se pudieron cargar las notificaciones.");
      const data = await res.json();
      setItems(data.items);
      setUnread(data.unread);
      setError("");
    } catch {
      setError("No se pudieron cargar las notificaciones.");
    }
  }, []);

  // El contador se actualiza cada minuto, al volver a la pestaña y cuando otra parte de la web avisa de un cambio
  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/notifications?limit=0", { cache: "no-store" });
        if (res.ok) setUnread((await res.json()).unread);
      } catch {
        /* sin conexión: se reintenta en el siguiente ciclo */
      }
    };
    const id = setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    window.addEventListener("notifications:changed", refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("notifications:changed", refresh);
    };
  }, []);

  function toggle() {
    const next = !open;
    setOpen(next);
    if (next) void load();
  }

  function openItem(item: NotificationData) {
    setOpen(false);
    if (!item.read) {
      setItems((prev) => prev?.map((i) => (i.id === item.id ? { ...i, read: true } : i)) ?? prev);
      setUnread((u) => Math.max(0, u - 1));
      fetch("/api/notifications/read", { method: "POST", headers: json, body: JSON.stringify({ id: item.id }) }).catch(() => {});
    }
    router.push(item.href);
  }

  function markAll() {
    setItems((prev) => prev?.map((i) => ({ ...i, read: true })) ?? prev);
    setUnread(0);
    fetch("/api/notifications/read", { method: "POST", headers: json, body: JSON.stringify({ all: true }) }).catch(() => {});
  }

  return (
    <div ref={ref} className="sm:relative">
      <button
        type="button"
        onClick={toggle}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread > 0 ? `Notificaciones, ${unread} sin leer` : "Notificaciones"}
        title="Notificaciones"
        // Icono con contador, igual que Mensajes a su lado
        className={`relative flex size-11 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft ${
          open ? "bg-panel-raised text-fg" : "text-muted hover:bg-panel-raised hover:text-fg"
        }`}
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && (
          <span key={unread} aria-hidden="true" className="absolute right-0 top-0 flex h-5 min-w-5 animate-pop items-center justify-center rounded-full border-2 border-panel bg-brand px-1 text-xs font-bold leading-none text-white tabular-nums motion-reduce:animate-none">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute inset-x-3 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] origin-top-right animate-pop overflow-y-auto rounded-xl border border-line bg-overlay shadow-overlay motion-reduce:animate-none sm:inset-x-auto sm:right-0 sm:mt-3 sm:w-96">
          <div className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
            <p className="flex items-center gap-2 font-heading text-sm font-bold text-fg">
              Notificaciones
              {unread > 0 && (
                <span className="rounded-full bg-brand px-2 py-0.5 text-xs text-white">
                  {unread} {unread === 1 ? "nueva" : "nuevas"}
                </span>
              )}
            </p>
            {unread > 0 && (
              <button type="button" onClick={markAll} className="text-xs text-muted hover:text-fg hover:underline">
                Marcar todas como leídas
              </button>
            )}
          </div>

          <div className="max-h-96 overflow-y-auto">
            {error ? (
              <p className="px-4 py-6 text-center text-sm text-danger">{error}</p>
            ) : items === null ? (
              <p className="px-4 py-6 text-center text-sm text-muted">Cargando...</p>
            ) : items.length === 0 ? (
              <p className="px-4 py-6 text-center text-sm text-muted">No tienes notificaciones.</p>
            ) : (
              <ul className="divide-y divide-line">
                {items.map((item) => (
                  <NotificationItem
                    key={item.id}
                    item={item}
                    onOpen={openItem}
                    onRemove={(id) => setItems((prev) => prev?.filter((i) => i.id !== id) ?? prev)}
                  />
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm">
            <Link href="/notifications" onClick={close} className="font-semibold text-brand-soft hover:underline">Ver todas</Link>
            <Link href="/social" onClick={close} className="text-muted hover:text-fg">Social</Link>
          </div>
        </div>
      )}
    </div>
  );
}
