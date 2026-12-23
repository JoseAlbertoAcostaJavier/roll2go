// Datos que la página de Inicio pasa a su tablero (los componentes no importan código de servidor).
import type { BookOption } from "@/lib/rules/catalog/types";
import type { RsvpAnswer } from "@/lib/shared/campaignSession";
import type { MyCampaignCharacter } from "@/lib/shared/campaignViews";

export type UpcomingSession = {
  campaignId: string;
  campaignName: string;
  isDm: boolean;
  /** El DM de la campaña: no se le pregunta si asiste (la convoca él). */
  dmId: string;
  at: string;
  place: string;
  note: string;
  rsvp: { userId: string; answer: RsvpAnswer }[];
  /** Tu respuesta (null si aún no has respondido). */
  mine: RsvpAnswer | null;
  memberIds: string[];
};

export type HomeCharacter = {
  id: string;
  name: string;
  portraitUrl: string | null;
  species: string;
  classes: { name: string; level: number; icon: string | null }[];
  canLevelUp: boolean;
  systemName: string;
  status: "active" | "retired" | "dead" | "npc";
  campaign: { id: string; name: string } | null;
  pending: boolean;
  updatedAt: string;
};

export type HomeDraft = {
  id: string;
  href: string;
  systemId: string;
  systemName: string;
  campaign: { id: string; name: string; available: boolean } | null;
  name: string;
  line: string;
  classIcon: string;
  stepsDone: number;
  stepsTotal: number;
  updatedAt: string;
};

/** «Continúa donde lo dejaste»: los personajes y los borradores más recientes, cada uno en su grupo. */
export type RecentWork = { characters: HomeCharacter[]; drafts: HomeDraft[] };

export type HomeCampaign = {
  id: string;
  name: string;
  systemId: string;
  systemName: string;
  status: string;
  imageId: string | null;
  logoId: string | null;
  shortDescription: string;
  players: number;
  mine: boolean;
  character: MyCampaignCharacter | null;
  pending: number;
  nextSessionAt: string | null;
};

export type HomeData = {
  featuredSession: (UpcomingSession & { people: { id: string; displayName: string }[] }) | null;
  otherSessions: UpcomingSession[];
  recent: RecentWork;
  totals: { characters: number; activeCharacters: number; drafts: number; campaigns: number; dmCampaigns: number };
  campaigns: HomeCampaign[];
  owners: Record<string, { username: string; displayName: string; avatarUrl: string | null }>;
  invites: { id: string; campaignName: string; systemName: string; inviter: { displayName: string; avatarUrl: string | null } | null }[];
  newCharacter: {
    campaigns: { id: string; name: string; systemId: string; restrictBooks: boolean; allowedBooks: string[]; sharedBooks: { id: string; name: string }[] }[];
    books: BookOption[];
  };
  notifications: {
    unread: number;
    items: {
      id: string;
      type: string;
      read: boolean;
      createdAt: string;
      text: string;
      href: string;
      actor: { username: string; displayName: string; avatarUrl: string | null } | null;
    }[];
  };
  messages: {
    unread: number;
    conversations: { pair: string; username: string; displayName: string; avatarUrl: string | null; mine: boolean; preview: string; unread: number; at: string }[];
  };
  friendRequests: number;
  /** Personajes que esperan tu aprobación en las campañas que diriges, por campaña. */
  pendingApprovals: { campaignId: string; campaignName: string; count: number }[];
  /** Todas las campañas activas que diriges (para elegir dónde fijar la próxima sesión). */
  directedCampaigns: { id: string; name: string }[];
};

type Totals = HomeData["totals"];

/** Indicadores de la cabecera de Inicio («8 personajes activos», «3 borradores», «2 campañas · diriges 2»): cada uno
    lleva a su sección. Los que están a cero no salen (salvo los personajes, que es lo primero que se busca). */
export function homeIndicators(t: Totals): { key: string; label: string; href: string }[] {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const out = [{ key: "characters", label: plural(t.activeCharacters, "personaje activo", "personajes activos"), href: "/characters" }];
  if (t.drafts) out.push({ key: "drafts", label: plural(t.drafts, "borrador", "borradores"), href: "/characters#drafts-title" });
  if (t.campaigns) {
    const camp = plural(t.campaigns, "campaña", "campañas");
    out.push({ key: "campaigns", label: t.dmCampaigns ? `${camp} · diriges ${t.dmCampaigns}` : camp, href: "/campaigns" });
  }
  return out;
}

/** «Tu actividad»: solo lo que espera algo de ti (invitaciones, solicitudes de amistad, mensajes y avisos sin leer).
    Sin nada de eso, la columna dice «Todo al día». */
export function homeActivity(home: Pick<HomeData, "invites" | "friendRequests" | "messages" | "notifications">) {
  const news = home.notifications.items.filter((n) => !n.read);
  const count = home.invites.length + home.friendRequests + home.messages.conversations.length + news.length;
  return { news, count, empty: count === 0 };
}
