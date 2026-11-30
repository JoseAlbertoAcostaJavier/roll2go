import "server-only";
// Inicio con sesión: lo que hace falta para llegar a la mesa. La próxima sesión de tus campañas (con tu respuesta), lo
// último que tocaste (personajes y borradores), tus campañas activas y lo pendiente (invitaciones, avisos, mensajes y
// solicitudes de amistad). Reutiliza las consultas de cada sección, que ya filtran por miembro y por dueño.
import { connectDB } from "@/lib/models/mongodb";
import { Friendship } from "@/lib/models/Friendship";
import { loadUserCards } from "@/lib/server/account/userCards";
import { campaignCardOf, listMyCampaigns } from "@/lib/server/campaigns/queries";
import { draftHref, listDrafts, type DraftCard } from "@/lib/server/characters/drafts";
import { listMyCharacters } from "@/lib/server/characters/queries";
import { listNotifications } from "@/lib/server/notifications/notifications";
import { listConversations } from "@/lib/server/social/messages";
import type { RsvpAnswer } from "@/lib/shared/campaignSession";
import type { HomeData, HomeDraft, UpcomingSession } from "@/lib/shared/home";

/** Una sesión se sigue mostrando unas horas después de empezar, por si se está jugando ahora mismo (como en la campaña). */
export const SESSION_GRACE_MS = 6 * 60 * 60 * 1000;
/** Tarjetas de «Continúa donde lo dejaste» y de «Tus campañas». */
export const RECENT_LIMIT = 4;
export const CAMPAIGN_LIMIT = 4;
export const MAX_RECENT_DRAFTS = 2;
export const MIN_RECENT_CHARACTERS = 2;

type SessionDoc = { at?: Date | string | null; place?: string; note?: string; rsvp?: { user: unknown; answer: RsvpAnswer }[] } | null | undefined;
type CampaignRow = { _id: unknown; name: string; owner: unknown; members?: unknown[]; nextSession?: SessionDoc; updatedAt?: Date | string };

/** Las sesiones fijadas de tus campañas que aún no han pasado (con margen), de la más cercana a la más lejana. */
export function upcomingSessions(campaigns: CampaignRow[], userId: string, now = Date.now()): UpcomingSession[] {
  return campaigns
    .flatMap((c) => {
      const ns = c.nextSession;
      const at = ns?.at ? new Date(ns.at) : null;
      if (!at || Number.isNaN(at.getTime()) || at.getTime() <= now - SESSION_GRACE_MS) return [];
      const rsvp = (ns?.rsvp ?? []).map((r) => ({ userId: String(r.user), answer: r.answer }));
      return [{
        campaignId: String(c._id),
        campaignName: c.name,
        isDm: String(c.owner) === userId,
        dmId: String(c.owner),
        at: at.toISOString(),
        place: ns?.place ?? "",
        note: ns?.note ?? "",
        rsvp,
        mine: rsvp.find((r) => r.userId === userId)?.answer ?? null,
        memberIds: (c.members ?? []).map(String),
      }];
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** Campañas para la portada: primero las que tienen sesión (la más cercana antes), luego por actividad reciente. */
export function orderCampaigns<T extends { nextSessionAt: string | null }>(cards: T[]): T[] {
  return cards
    .map((c, i) => ({ c, i }))
    .sort((a, b) => {
      if (a.c.nextSessionAt && b.c.nextSessionAt) return a.c.nextSessionAt.localeCompare(b.c.nextSessionAt);
      if (a.c.nextSessionAt) return -1;
      if (b.c.nextSessionAt) return 1;
      return a.i - b.i; // ya vienen por actividad
    })
    .map(({ c }) => c);
}

/** Lo último que has tocado, en dos grupos: los borradores (como mucho `maxDrafts`) y los personajes, que ocupan el
    resto de las `limit` plazas (al menos `minCharacters`): la ficha es lo que se usa en la mesa y no debe quedar fuera
    por varios borradores a medias. Los borradores de una campaña que ya no es tuya no se pueden seguir, así que no se
    proponen aquí (siguen en «Mis personajes» para descartarlos). */
export function recentWork<C extends { updatedAt: string }>(
  characters: C[],
  drafts: DraftCard[],
  { limit = RECENT_LIMIT, maxDrafts = MAX_RECENT_DRAFTS, minCharacters = MIN_RECENT_CHARACTERS } = {},
): { characters: C[]; drafts: HomeDraft[] } {
  const byDate = <T extends { updatedAt: string }>(list: T[]) => [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const draftCards = byDate(drafts.filter((d) => !d.campaign || d.campaign.available))
    .slice(0, maxDrafts)
    .map((d) => ({ ...d, href: draftHref(d) }));
  return { characters: byDate(characters).slice(0, Math.max(minCharacters, limit - draftCards.length)), drafts: draftCards };
}

/** Todo lo de Inicio para un usuario con sesión. */
export async function loadHome(userId: string): Promise<HomeData> {
  await connectDB();
  const [campaignData, characterData, drafts, notifications, conversations, friendRequests] = await Promise.all([
    listMyCampaigns(userId, { q: "", owner: "all", status: "active", sort: "recent" }),
    listMyCharacters(userId, { q: "", status: "active", sort: "recent" }),
    listDrafts(userId),
    listNotifications(userId, 5),
    listConversations(userId),
    Friendship.countDocuments({ recipient: userId, status: "pending" }),
  ]);

  const { campaigns, ownerCards, invites, counts, characterByCampaign, pendingByCampaign } = campaignData;
  const sessions = upcomingSessions(campaigns as CampaignRow[], userId);

  // La sesión destacada lleva quién viene: solo los nombres de los miembros de esa campaña (los mismos que ve en ella)
  const featured = sessions[0] ?? null;
  const cards = featured ? await loadUserCards(featured.memberIds) : new Map();
  const ownerId = featured ? String(campaigns.find((c) => String(c._id) === featured.campaignId)?.owner ?? "") : "";
  const people = [...cards.values()]
    .sort((a, b) => Number(b.id === ownerId) - Number(a.id === ownerId) || a.displayName.localeCompare(b.displayName, "es"))
    .map((p) => ({ id: p.id, displayName: p.displayName }));

  const campaignCards = orderCampaigns(
    campaigns.map((c) =>
      campaignCardOf(c, userId, { character: characterByCampaign.get(String(c._id)) ?? null, pending: pendingByCampaign.get(String(c._id)) ?? 0 }),
    ),
  ).slice(0, CAMPAIGN_LIMIT);
  const owners = Object.fromEntries(
    campaignCards.flatMap((c) => {
      const o = ownerCards.get(String(campaigns.find((x) => String(x._id) === c.id)?.owner));
      return o ? [[c.id, { username: o.username, displayName: o.displayName, avatarUrl: o.avatarUrl }]] : [];
    }),
  );

  const notificationItems = notifications.items ?? [];
  return {
    featuredSession: featured
      ? {
          ...featured,
          // Solo las respuestas de quien sigue en la campaña (como en su resumen)
          rsvp: featured.rsvp.filter((r) => cards.has(r.userId)),
          people,
        }
      : null,
    otherSessions: sessions.slice(1),
    recent: recentWork(characterData.cards, drafts),
    totals: {
      characters: characterData.counts.all,
      activeCharacters: characterData.counts.active,
      drafts: drafts.length,
      campaigns: counts.all,
      dmCampaigns: counts.mine,
    },
    campaigns: campaignCards,
    owners,
    invites,
    newCharacter: { campaigns: characterData.dialogCampaigns, books: characterData.books },
    notifications: { unread: notifications.unread, items: notificationItems },
    messages: {
      unread: conversations.conversations.reduce((sum, c) => sum + c.unread, 0),
      conversations: conversations.conversations.filter((c) => c.unread > 0).slice(0, 3),
    },
    friendRequests,
    pendingApprovals: campaigns.flatMap((c) => {
      const count = pendingByCampaign.get(String(c._id)) ?? 0;
      return count ? [{ campaignId: String(c._id), campaignName: c.name, count }] : [];
    }),
    directedCampaigns: campaigns
      .filter((c) => String(c.owner) === userId)
      .map((c) => ({ id: String(c._id), name: c.name })),
  };
}
