"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, KeyRound, Trash2, User } from "lucide-react";

const ITEMS = [
  { label: "Perfil", href: "/settings/profile", icon: User },
  { label: "Cuenta", href: "/settings/account", icon: KeyRound },
  { label: "Notificaciones", href: "/settings/notifications", icon: Bell },
];
const DANGER = { label: "Borrar cuenta", href: "/settings/delete", icon: Trash2 };

export default function SettingsNav() {
  const pathname = usePathname() ?? "";
  const link = ({ label, href, icon: Icon }: typeof DANGER, danger = false) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        aria-current={active ? "page" : undefined}
        className={`flex items-center gap-3 whitespace-nowrap rounded-md border-l-4 px-4 py-2.5 text-sm font-semibold transition-colors ${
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
    <nav aria-label="Ajustes" className="flex gap-1 overflow-x-auto md:flex-col">
      {ITEMS.map((item) => link(item))}
      <span aria-hidden="true" className="mx-1 w-px shrink-0 bg-line md:mx-0 md:my-3 md:h-px md:w-auto" />
      {link(DANGER, true)}
    </nav>
  );
}