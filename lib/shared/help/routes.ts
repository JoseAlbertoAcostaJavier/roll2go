/* Páginas de Roll2Go a las que puede enlazar la ayuda del Asistente de Rol. Solo direcciones fijas que existen (un test
   comprueba que cada una tiene su página en app/): el asistente nunca enlaza una dirección inventada (AC-23). Las
   páginas con id (una ficha, una campaña) no se enlazan desde la ayuda: dependen de cada usuario. */

export type HelpRoute = { label: string; href: string; /** Otros nombres con los que se nombra en las respuestas. */ aliases?: string[] };

export const HELP_ROUTES: Record<string, HelpRoute> = {
  characters: { label: "Mis personajes", href: "/characters" },
  campaigns: { label: "Mis campañas", href: "/campaigns" },
  systems: { label: "Sistemas", href: "/systems", aliases: ["Sistemas y reglas"] },
  social: { label: "Social", href: "/social" },
  messages: { label: "Mensajes", href: "/messages" },
  notifications: { label: "Notificaciones", href: "/notifications" },
  news: { label: "Noticias", href: "/news" },
  "settings-profile": { label: "Perfil", href: "/settings/profile" },
  "settings-account": { label: "Cuenta y seguridad", href: "/settings/account" },
  "settings-notifications": { label: "Ajustes de notificaciones", href: "/settings/notifications" },
  "settings-delete": { label: "Borrar cuenta", href: "/settings/delete" },
  "settings-assistant": { label: "Asistente de Rol", href: "/settings/assistant", aliases: ["Ajustes del asistente"] },
};
