"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bell, KeyRound, LogOut, MessageCircle, SlidersHorizontal, Trash2, User } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import { PROFILE_SECTIONS, useProfileSection } from "@/app/components/account/profileSections";

const ITEMS = [
  { label: "Perfil", href: "/settings/profile", icon: User },
  { label: "Cuenta y seguridad", href: "/settings/account", icon: KeyRound },
  { label: "Notificaciones", href: "/settings/notifications", icon: Bell },
  { label: "Preferencias", href: "/settings/preferences", icon: SlidersHorizontal },
  { label: "Asistente de Rol", href: "/settings/assistant", icon: MessageCircle },
];
const DANGER = { label: "Borrar cuenta", href: "/settings/delete", icon: Trash2 };

const row = "flex min-h-11 shrink-0 items-center md:w-full gap-3 whitespace-nowrap rounded-md px-3 py-2.5 text-sm font-semibold transition-colors";

/* Navegación de Ajustes. En escritorio, columna lateral: arriba quién eres (con enlace a tu perfil público), los
   apartados (los de Perfil desplegados bajo él cuando estás en Perfil) y, separados al final, «Borrar cuenta» y
   «Cerrar sesión». En móvil, fila desplazable con los apartados (los de Perfil los muestra el propio formulario). */
export default function SettingsNav({ user }: { user: { username: string; displayName: string; avatarUrl: string | null } }) {
  const pathname = usePathname() ?? "";
  const router = useRouter();
  const section = useProfileSection();

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/");
    router.refresh();
  }

  const link = ({ label, href, icon: Icon }: typeof DANGER, danger = false) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`${row} ${
          active
            ? "bg-panel text-fg shadow-[inset_3px_0_0_var(--color-brand)]"
            : `hover:bg-panel ${danger ? "text-muted hover:text-danger" : "text-muted hover:text-fg"}`
        }`}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
      </Link>
    );
  };

  return (
    <aside className="min-w-0 md:sticky md:top-24 md:self-start">
      {/* Quién eres: solo en escritorio; en móvil ya lo dice la cabecera de la app */}
      <div className="mb-5 hidden items-center gap-3 border-b border-line pb-5 md:flex">
        <Avatar url={user.avatarUrl} size={44} />
        <div className="min-w-0">
          <p className="truncate font-heading font-bold text-fg">{user.displayName}</p>
          <Link href="/profile" className="text-sm font-semibold text-brand-soft hover:underline">
            Ver mi perfil
          </Link>
        </div>
      </div>

      <nav aria-label="Ajustes" className="-mx-5 flex gap-1 overflow-x-auto px-5 [scrollbar-width:none] md:mx-0 md:flex-col md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {ITEMS.map((item) => (
          <div key={item.href} className="contents md:block">
            {link(item)}
            {item.href === "/settings/profile" && pathname === item.href && (
              <ul className="ml-5 mt-1 mb-1 hidden border-l border-line md:block">
                {PROFILE_SECTIONS.map((s) => (
                  <li key={s.id}>
                    {/* <a> y no <Link>: solo cambia el #ancla, que es lo que escucha el formulario */}
                    <a
                      href={`#${s.id}`}
                      aria-current={section === s.id ? "location" : undefined}
                      className={`-ml-px flex min-h-9 items-center border-l-2 py-1.5 pl-4 pr-2 text-sm transition-colors ${
                        section === s.id ? "border-fg font-semibold text-fg" : "border-transparent text-muted hover:text-fg"
                      }`}
                    >
                      {s.label}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
        <span aria-hidden="true" className="mx-1 w-px shrink-0 bg-line md:mx-0 md:my-3 md:h-px md:w-auto" />
        {link(DANGER, true)}
        <button type="button" onClick={logout} className={`${row} text-muted hover:bg-panel hover:text-fg`}>
          <LogOut size={16} aria-hidden="true" /> Cerrar sesión
        </button>
      </nav>
    </aside>
  );
}
