export const NOTIFICATION_TYPES = [
  "friend_request",
  "friend_accepted",
  "message",
  "system",
  "forum_reply",
  "campaign_joined",
  "campaign_removed",
  "campaign_invite",
  "campaign_note",
  "campaign_post",
  "campaign_session",
  "campaign_level_up",
  "character_created",
  "character_import_request",
  "character_level_up",
  "character_approved",
  "character_rejected",
  "character_removed",
  "character_left",
  "book_like",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];
// Tipos de aviso de campaña que se pueden activar o desactivar por separado para el correo
export const CAMPAIGN_EMAIL_PREFS = [
  { key: "notes", title: "Nuevas notas", desc: "Notas nuevas en el diario de campaña." },
  { key: "forum", title: "Mensajes del foro", desc: "Hilos nuevos y respuestas a tus mensajes." },
  { key: "invites", title: "Invitaciones", desc: "Cuando alguien te invita a una campaña." },
  { key: "removals", title: "Expulsiones", desc: "Cuando el DM te expulsa de una campaña." },
  { key: "dm", title: "Avisos del DM", desc: "En tus campañas: nuevos jugadores, personajes y solicitudes de importación." },
] as const;
export type CampaignEmailPref = (typeof CAMPAIGN_EMAIL_PREFS)[number]["key"];
export type EmailPref = "messages" | "social" | CampaignEmailPref;

export type EmailPrefs = {
  campaigns?: boolean; // interruptor antiguo: se usa para los tipos de campaña que no se han tocado
  messages?: boolean;
  /** Si el correo de un mensaje incluye el texto (sin valor = sí). */
  messagePreview?: boolean;
  social?: boolean;
  campaignTypes?: Partial<Record<CampaignEmailPref, boolean>>;
};

// Valores por defecto para cuentas que todavía no han tocado sus preferencias
const DEFAULTS = { campaigns: true, messages: false, social: true };

// ¿Quiere el usuario este correo?
export function wantsEmail(prefs: EmailPrefs | undefined, pref: EmailPref): boolean {
  if (pref === "messages" || pref === "social") return prefs?.[pref] ?? DEFAULTS[pref];
  return prefs?.campaignTypes?.[pref] ?? prefs?.campaigns ?? DEFAULTS.campaigns;
}

// ¿El correo de un mensaje directo incluye lo que te han escrito?
export const wantsMessagePreview = (prefs: EmailPrefs | undefined) => prefs?.messagePreview !== false;

// A qué opción de correo (Ajustes → Notificaciones) pertenece cada tipo. null = nunca se envía correo.
export function emailPrefFor(type: NotificationType): EmailPref | null {
  switch (type) {
    case "friend_request":
    case "friend_accepted":
      return "social";
    case "message":
      return "messages";
    case "campaign_note":
    case "campaign_session":
      return "notes";
    case "campaign_post":
    case "forum_reply":
      return "forum";
    case "campaign_invite":
    case "character_approved":
    case "campaign_level_up":
      return "invites";
    case "campaign_removed":
    case "character_rejected":
    case "character_removed":
      return "removals";
    case "campaign_joined":
    case "character_created":
    case "character_import_request":
    case "character_level_up":
    case "character_left":
      return "dm";
    case "system":
    case "book_like":
      return null;
  }
}

type Actor = { username: string; displayName: string } | null;
type CampaignRef = { id: string; name: string } | null;

// Texto y enlace de una notificación (se usan en la campana y en el correo)
export function describeNotification(
  n: { type: NotificationType; count?: number; text?: string; post?: string; character?: string; news?: string },
  actor: Actor,
  campaign: CampaignRef,
): { text: string; href: string } {
  const who = actor?.displayName ?? "Alguien";
  const where = campaign?.name ?? "una campaña";
  const campaignHref = campaign ? `/campaigns/${campaign.id}` : "/campaigns";

  switch (n.type) {
    case "friend_request":
      return { text: `Solicitud de amistad de ${who}`, href: "/social?tab=solicitudes" };
    case "friend_accepted":
      return {
        text: `${who} ha aceptado tu solicitud de amistad`,
        href: actor ? `/users/${actor.username}` : "/social",
      };
    case "message":
      return {
        text:
          (n.count ?? 1) > 1
            ? `Has recibido ${n.count} mensajes de ${who}`
            : `Has recibido un mensaje de ${who}`,
        href: actor ? `/messages/${actor.username}` : "/messages",
      };
    case "system":
      // Las de una publicación oficial llevan a su página; los avisos de solo texto, a la lista de notificaciones
      return { text: n.text ?? "Aviso de Roll2Go", href: n.news ? `/news/${n.news}` : "/notifications" };
    case "campaign_joined":
      return {
        text: `${who} se ha unido a ${where}`,
        href: `${campaignHref}/members`,
      };
    case "campaign_removed":
      return { text: `Has sido expulsado de ${where}`, href: "/campaigns" };
    case "campaign_invite":
      return { text: `${who} te ha invitado a ${where}`, href: "/campaigns" };
    case "campaign_note":
      return {
        text:
          (n.count ?? 1) > 1
            ? `Hay ${n.count} notas nuevas en ${where}`
            : `${who} ha publicado una nueva nota en ${where}`,
        href: `${campaignHref}/log`,
      };
    case "campaign_post": {
      const many = (n.count ?? 1) > 1;
      return {
        text: many ? `Hay ${n.count} mensajes nuevos en ${where}` : `${who} ha publicado un nuevo mensaje en ${where}`,
        // Un solo mensaje enlaza directo a su hilo; varios, a la lista del foro
        href: !many && n.post ? `${campaignHref}/forum/${n.post}` : `${campaignHref}/forum`,
      };
    }
    case "forum_reply":
      return {
        text:
          (n.count ?? 1) > 1
            ? `Hay ${n.count} respuestas nuevas a tu mensaje en ${where}`
            : `${who} ha respondido a tu mensaje en ${where}`,
        href: n.post ? `${campaignHref}/forum/${n.post}` : `${campaignHref}/forum`,
      };
    case "character_created":
      return {
        text: `${who} ha creado un personaje en ${where}`,
        href: `${campaignHref}/characters`,
      };
    // En los avisos de personajes de la campaña, `text` es el nombre del personaje
    case "character_import_request":
      return {
        text: `${who} solicita unir a ${n.text ?? "un personaje"} a ${where}`,
        href: `${campaignHref}/characters`,
      };
    case "character_approved":
      return {
        text: `${who} ha aceptado a ${n.text ?? "tu personaje"} en ${where}`,
        href: `${campaignHref}/characters`,
      };
    case "character_rejected":
      return {
        text: `${who} ha denegado a ${n.text ?? "tu personaje"} en ${where}`,
        href: n.character ? `/characters/${n.character}` : "/characters",
      };
    case "character_removed":
      return {
        text: `${who} ha sacado a ${n.text ?? "tu personaje"} de ${where}`,
        href: n.character ? `/characters/${n.character}` : "/characters",
      };
    case "character_left":
      return {
        text: `${who} ha sacado a ${n.text ?? "un personaje"} de ${where}`,
        href: `${campaignHref}/characters`,
      };
    case "character_level_up":
      // `text` es «{personaje} a nivel N»
      return {
        text: `${who} ha subido a ${n.text ?? "un personaje"}`,
        href: n.character ? `/characters/${n.character}` : `${campaignHref}/characters`,
      };
    // `text` es la fecha ya escrita («sáb, 22 nov, 18:00»)
    case "campaign_session":
      return {
        text: `${who} ha fijado la próxima sesión de ${where}${n.text ? `: ${n.text}` : ""}`,
        href: campaignHref,
      };
    // `text` es el nivel; `character`, el personaje que debe subir
    case "campaign_level_up":
      return {
        text: `${who} sube al grupo de ${where} a nivel ${n.text ?? "siguiente"}`,
        href: n.character ? `/characters/${n.character}/level-up` : `${campaignHref}/characters`,
      };
    case "book_like":
      return {
        text: `${who} ha dado like a uno de tus libros de reglas`,
        href: "/notifications",
      };
  }
}
