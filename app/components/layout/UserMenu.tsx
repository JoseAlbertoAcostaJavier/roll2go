"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, Pencil, Settings, User as UserIcon, MessageSquare, Megaphone, ShieldAlert, Users } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import useDismiss from "@/app/components/ui/useDismiss";

export type NavUser = { id: string; username: string; displayName: string; role?: "user" | "admin"; avatarUrl: string | null };

const item =
  "flex min-h-11 w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm text-fg transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-soft";

export default function UserMenu({ user }: { user: NavUser }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useDismiss(ref, open, () => setOpen(false));

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setOpen(false);
    router.refresh();
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        // En móvil solo se ve el avatar: el nombre accesible no puede depender del texto oculto
        aria-label={`Menú de ${user.displayName}`}
        className={`flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-1.5 uppercase transition-colors hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft sm:px-2 ${open ? "text-fg" : "text-muted"}`}
      >
        <Avatar url={user.avatarUrl} size={28} />
        <span className="hidden max-w-32 truncate text-meta font-bold tracking-wide sm:block">
          Hola, {user.displayName}
        </span>
        <ChevronDown size={14} className={`hidden text-muted transition-transform duration-200 motion-reduce:transition-none sm:block ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-50 mt-3 max-h-[calc(100dvh-5rem)] w-64 max-w-[calc(100vw-2rem)] origin-top-right animate-pop overflow-y-auto rounded-xl border border-line bg-overlay p-2 shadow-overlay motion-reduce:animate-none"
        >
          <div className="mb-2 border-b border-line px-3 pb-4 pt-2">
            <p className="truncate text-sm font-bold">{user.displayName}</p>
            <p className="truncate text-xs text-muted">@{user.username}</p>
          </div>
          <Link href="/profile" role="menuitem" onClick={() => setOpen(false)} className={item}>
            <UserIcon size={16} aria-hidden="true" /> Ver mi perfil
          </Link>
          <Link href="/social" role="menuitem" onClick={() => setOpen(false)} className={item}>
            <Users size={16} aria-hidden="true" /> Mis amigos
          </Link>
          <Link href="/messages" role="menuitem" onClick={() => setOpen(false)} className={item}>
            <MessageSquare size={16} aria-hidden="true" /> Mensajes
          </Link>          
          <Link href="/settings/profile" role="menuitem" onClick={() => setOpen(false)} className={item}>
            <Pencil size={16} aria-hidden="true" /> Editar perfil
          </Link>
          <Link href="/settings/account" role="menuitem" onClick={() => setOpen(false)} className={item}>
            <Settings size={16} aria-hidden="true" /> Mi cuenta
          </Link>
          {user.role === "admin" && (
            <Link href="/admin/announcements" role="menuitem" onClick={() => setOpen(false)} className={item}>
              <Megaphone size={16} aria-hidden="true" /> Avisos de Roll2Go
            </Link>
          )}
          {user.role === "admin" && (
            <Link href="/admin/users" role="menuitem" onClick={() => setOpen(false)} className={item}>
              <ShieldAlert size={16} aria-hidden="true" /> Usuarios de Roll2Go
            </Link>
          )}
          <button type="button" role="menuitem" onClick={logout} className={`${item} border-t border-line`}>
            <LogOut size={16} aria-hidden="true" /> Cerrar sesión
          </button>
        </div>
      )}
    </div>
  );
}
