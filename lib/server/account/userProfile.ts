import "server-only";
// Perfil de un jugador tal como lo ve otro usuario (o él mismo): cabecera, preferencias, personajes y amigos, según su
// privacidad. Lo que no se puede ver no sale del servidor.
import { connectDB } from "@/lib/models/mongodb";
import { User } from "@/lib/models/User";
import { Friendship } from "@/lib/models/Friendship";
import { Character } from "@/lib/models/Character";
import { relationBetween } from "@/lib/server/social/friends";
import { blockStatus } from "@/lib/server/social/blocks";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { speciesLabel } from "@/lib/rules/dnd2024/sheet/labels";
import { classesOf } from "@/lib/rules/dnd2024/sheet/upgrade";
import { BANNER_NONE, BANNER_ROTATE, bannerOf, canSee, privacyOf, type Viewer } from "@/lib/shared/profile";
import type { ProfileCharacter, ProfilePage, UserCard } from "@/lib/shared/users";
import { system as rpgSystems } from "@/lib/utils/systems";
export type { ProfilePage } from "@/lib/shared/users";

/** Personajes y amigos que se listan como mucho en un perfil. */
export const PROFILE_LIST_LIMIT = 60;

type UserDoc = {
  _id: unknown; username: string; displayName?: string; pronouns?: string; location?: string; bio?: string; avatarId?: unknown;
  lookingForGroup?: boolean; favoriteSystems?: string[]; playingSince?: number | null; privacy?: unknown; createdAt?: Date;
  banner?: string;
};

const avatarOf = (id: unknown) => (id ? `/api/images/${id}` : null);

/* Perfil de `username` visto por `viewerId`, con la relación entre ambos y los bloqueos. Un bloqueo en cualquier
   sentido cuenta como «otro» aunque fueran amigos. null si no existe o no está verificado. */
export async function loadProfilePage(viewerId: string, username: string): Promise<ProfilePage | null> {
  await connectDB();
  const u = await User.findOne({ usernameLower: username.toLowerCase(), verified: true })
    .select("username displayName pronouns location bio avatarId lookingForGroup favoriteSystems playingSince privacy createdAt banner")
    .lean<UserDoc>();
  if (!u) return null;
  const ownerId = String(u._id);

  const self = ownerId === viewerId;
  const [relation, block] = self
    ? (["none", { byMe: false, byThem: false, any: false }] as const)
    : await Promise.all([relationBetween(viewerId, ownerId), blockStatus(viewerId, ownerId)]);
  const viewer: Viewer = self ? "self" : relation === "friend" && !block.any ? "friend" : "other";

  const privacy = privacyOf(u.privacy);
  const seeCharacters = canSee(privacy.characters, viewer);
  const seeFriends = canSee(privacy.friends, viewer);
  const friendFilter = { status: "accepted", $or: [{ requester: u._id }, { recipient: u._id }] };
  const characterFilter = { owner: u._id, ...(viewer === "self" ? {} : { status: { $ne: "npc" } }) };

  const [friendCount, characterCount, characters, friends] = await Promise.all([
    seeFriends ? Friendship.countDocuments(friendFilter) : null,
    seeCharacters ? Character.countDocuments(characterFilter) : null,
    seeCharacters ? characterCards(characterFilter) : null,
    seeFriends ? friendCards(ownerId, friendFilter) : null,
  ]);

  // Portada: el personaje que eligió (es una elección pública, así que se ve aunque sus personajes sean privados) o, con
  // «rotar», un retrato al azar de los personajes que el visitante puede ver; cambia en cada visita
  const banner = bannerOf(u.banner);
  let bannerUrl: string | null = null;
  if (banner !== BANNER_NONE && banner !== BANNER_ROTATE) {
    const chosen = await Character.findOne({ _id: banner, owner: u._id }).select("portraitId").lean();
    bannerUrl = chosen?.portraitId ? avatarOf(chosen.portraitId) : null;
  }
  if (banner === BANNER_ROTATE || (banner !== BANNER_NONE && !bannerUrl)) {
    const pool = (characters ?? []).filter((c) => c.portraitUrl && c.status !== "npc");
    bannerUrl = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)].portraitUrl : null;
  }

  return {
    id: ownerId,
    username: u.username,
    displayName: u.displayName || u.username,
    pronouns: u.pronouns ?? "",
    location: canSee(privacy.location, viewer) ? (u.location ?? "") : null,
    bio: u.bio ?? "",
    avatarUrl: avatarOf(u.avatarId),
    memberSince: (u.createdAt ?? new Date()).toISOString(),
    lookingForGroup: !!u.lookingForGroup,
    favoriteSystems: (u.favoriteSystems ?? []).flatMap((id) => {
      const s = rpgSystems.find((x) => x.id === id);
      return s ? [{ id: s.id, name: s.name }] : [];
    }),
    playingSince: typeof u.playingSince === "number" ? u.playingSince : null,
    viewer,
    relation,
    blockedByMe: block.byMe,
    blockedByThem: block.byThem,
    privacy: viewer === "self" ? privacy : null,
    friendCount,
    characterCount,
    characters,
    friends,
    bannerUrl,
  };
}

// Tarjetas de la galería: los más recientes primero (los PNJ, que son del DM, solo los ve su dueño)
async function characterCards(filter: Record<string, unknown>): Promise<ProfileCharacter[]> {
  const rows = await Character.find(filter)
    .select("name systemId status portraitId sheet.species sheet.lineage sheet.classes sheet.classesSummary")
    .sort({ updatedAt: -1 })
    .limit(PROFILE_LIST_LIMIT)
    .lean();
  return rows.map((c) => {
    const s = c.sheet ?? {};
    return {
      id: String(c._id),
      name: c.name,
      portraitUrl: avatarOf(c.portraitId),
      species: s.species?.name ? speciesLabel(s.species.name, s.lineage?.name) : "",
      classes: classesOf(s).flatMap((k) => (k.class?.name
        ? [{ name: k.class.name, level: k.level ?? 0, icon: k.class.ref?.key ? bareName(k.class.ref.key) : null }]
        : [])),
      systemName: rpgSystems.find((r) => r.id === c.systemId)?.name ?? c.systemId,
      status: c.status,
    };
  });
}

// Amigos del perfil (los de las amistades aceptadas más recientes; las cuentas borradas no salen)
async function friendCards(ownerId: string, filter: Record<string, unknown>): Promise<UserCard[]> {
  const rows = await Friendship.find(filter).select("requester recipient").sort({ updatedAt: -1 }).limit(PROFILE_LIST_LIMIT).lean();
  const ids = rows.map((r) => (String(r.requester) === ownerId ? String(r.recipient) : String(r.requester)));
  const users = await User.find({ _id: { $in: ids } }).select("username displayName avatarId").lean<UserDoc[]>();
  const byId = new Map(users.map((x) => [String(x._id), x]));
  return ids.flatMap((id) => {
    const x = byId.get(id);
    return x ? [{ id, username: x.username, displayName: x.displayName || x.username, avatarUrl: avatarOf(x.avatarId) }] : [];
  });
}
