"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare } from "lucide-react";

// Acceso a Mensajes del Navbar: un icono con el número de mensajes sin leer. Se actualiza cada minuto, al volver a la
// pestaña y cuando una conversación avisa de un cambio (`notifications:changed`).
export default function MessagesButton({ initialUnread }: { initialUnread: number }) {
  const [unread, setUnread] = useState(initialUnread);
  const pathname = usePathname() ?? "";
  const active = pathname === "/messages" || pathname.startsWith("/messages/");

  useEffect(() => {
    const refresh = async () => {
      if (document.hidden) return;
      try {
        const res = await fetch("/api/messages", { cache: "no-store" });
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

  return (
    <Link
      href="/messages"
      aria-current={active ? "page" : undefined}
      aria-label={unread > 0 ? `Mensajes, ${unread} sin leer` : "Mensajes"}
      title="Mensajes"
      className={`relative flex size-11 items-center justify-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft ${
        active ? "bg-brand/10 text-brand-soft" : "text-muted hover:bg-panel-raised hover:text-fg"
      }`}
    >
      <MessageSquare size={20} aria-hidden="true" />
      {unread > 0 && (
        <span
          key={unread}
          aria-hidden="true"
          className="absolute right-0 top-0 flex h-5 min-w-5 animate-pop items-center justify-center rounded-full border-2 border-panel bg-brand px-1 text-xs font-bold leading-none text-white tabular-nums motion-reduce:animate-none"
        >
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
