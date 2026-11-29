"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, KeyRound, MessageCircle, Trash2, User } from "lucide-react";
import { PROFILE_SECTIONS, useProfileSection } from "@/app/components/account/profileSections";

const ITEMS = [
  { label: "Perfil", href: "/settings/profile", icon: User },
  { label: "Cuenta", href: "/settings/account", icon: KeyRound },
  { label: "Notificaciones", href: "/settings/notifications", icon: Bell },
  { label: "Asistente de Rol", href: "/settings/assistant", icon: MessageCircle },
];
const DANGER = { label: "Borrar cuenta", href: "/settings/delete", icon: Trash2 };

/* Navegación de Ajustes: en escritorio, columna lateral con los apartados de Perfil desplegados bajo él cuando estás en
   Perfil; en móvil, fila desplazable (los apartados de Perfil los muestra el propio formulario). */
export default function SettingsNav() {
  const pathname = usePathname() ?? "";
  const section = useProfileSection();
  const link = ({ label, href, icon: Icon }: typeof DANGER, danger = false) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex min-h-11 items-center gap-3 whitespace-nowrap rounded-md border-l-4 px-4 py-2.5 text-sm font-semibold transition-colors ${
          active
            ? "border-brand bg-panel text-fg"
            : `border-transparent hover:bg-panel ${danger ? "text-muted hover:text-danger" : "text-muted hover:text-fg"}`
        }`}
      >
        <Icon size={16} aria-hidden="true" />
        {label}
      </Link>
    );
  };
  // «Borrar cuenta» va aparte, al final y separado del resto
  return (
    <nav aria-label="Ajustes" className="flex gap-1 overflow-x-auto md:sticky md:top-24 md:flex-col md:self-start">
      {ITEMS.map((item) => (
        <div key={item.href} className="contents md:block">
          {link(item)}
          {item.href === "/settings/profile" && pathname === item.href && (
            <ul className="ml-6 mt-1 hidden border-l border-line md:block">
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
    </nav>
  );
}
