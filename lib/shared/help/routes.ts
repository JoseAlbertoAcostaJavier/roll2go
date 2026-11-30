/* Páginas de Roll2Go a las que puede enlazar la ayuda del Asistente de Rol. Solo direcciones fijas que existen (un test
   comprueba que cada una tiene su página en app/): el asistente nunca enlaza una dirección inventada (AC-23). Las
   páginas con id (una ficha, una campaña) no se enlazan desde la ayuda: dependen de cada usuario. */

export type HelpRoute = {
  label: string;
  href: string;
  /** Una línea para la tarjeta de navegación del panel («Gestiona tus campañas y jugadores»). */
  description?: string;
  /** Otros nombres con los que se nombra en las respuestas. */
  aliases?: string[];
};

export const HELP_ROUTES: Record<string, HelpRoute> = {
  characters: { label: "Mis personajes", href: "/characters", description: "Crea, edita y consulta tus personajes" },
  campaigns: { label: "Mis campañas", href: "/campaigns", description: "Gestiona tus campañas y jugadores" },
  systems: { label: "Sistemas", href: "/systems", description: "Compendio de clases, especies, dotes y conjuros", aliases: ["Sistemas y reglas"] },
  social: { label: "Social", href: "/social", description: "Amigos, solicitudes y comunidad" },
  messages: { label: "Mensajes", href: "/messages", description: "Conversaciones privadas con otros usuarios" },
  notifications: { label: "Notificaciones", href: "/notifications", description: "Invitaciones, avisos y novedades" },
  news: { label: "Noticias", href: "/news", description: "Novedades de Roll2Go" },
  "settings-profile": { label: "Perfil", href: "/settings/profile", description: "Nombre, avatar y presentación" },
  "settings-account": { label: "Cuenta y seguridad", href: "/settings/account", description: "Correo, contraseña y sesiones" },
  "settings-notifications": { label: "Ajustes de notificaciones", href: "/settings/notifications", description: "Qué avisos recibes y cómo" },
  "settings-delete": { label: "Borrar cuenta", href: "/settings/delete", description: "Borra tu cuenta y tus datos" },
  "settings-assistant": { label: "Asistente de Rol", href: "/settings/assistant", description: "Conversaciones guardadas del asistente", aliases: ["Ajustes del asistente"] },
};
