import "server-only";
// Perfil de un jugador tal como lo ve otro usuario (o él mismo): cabecera, preferencias, personajes y amigos, según su
// privacidad. Lo que no se puede ver no sale del servidor.
import { connectDB } from "@/lib/models/mongodb";
import { User } from "@/lib/models/User";
import { Friendship } from "@/lib/models/Friendship";
import { Character } from "@/lib/models/Character";
import { relationBetween } from "@/lib/server/social/friends";
import { blockStatus, blockedIdsOf } from "@/lib/server/social/blocks";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { speciesLabel } from "@/lib/rules/dnd2024/sheet/labels";
import { classesOf } from "@/lib/rules/dnd2024/sheet/upgrade";
import {
  BANNER_CUSTOM, BANNER_NONE, BANNER_ROTATE, bannerFocusOf, bannerOf, bannerSeed, canSee, privacyOf, stablePick, type ProfilePreview, type Viewer,
} from "@/lib/shared/profile";
import type { ProfileCharacter, ProfilePage, Relation, UserCard } from "@/lib/shared/users";
import { system as rpgSystems } from "@/lib/utils/systems";
import { characterPortraitUrl } from "@/lib/shared/defaultPortraits";
export type { ProfilePage } from "@/lib/shared/users";

/** Personajes y amigos que se listan como mucho en un perfil. */
export const PROFILE_LIST_LIMIT = 60;

type UserDoc = {
  _id: unknown; username: string; displayName?: string; pronouns?: string; location?: string; bio?: string; avatarId?: unknown;
  lookingForGroup?: boolean; favoriteSystems?: string[]; playingSince?: number | null; privacy?: unknown; createdAt?: Date;
  banner?: string; bannerImageId?: unknown; bannerAnimated?: boolean; bannerFocus?: unknown; featuredCharacters?: unknown[];
};

const avatarOf = (id: unknown) => (id ? `/api/images/${id}` : null);

/** Amistades que se revisan como mucho para contar y listar los amigos de un perfil. */
const FRIEND_SCAN_LIMIT = 1000;

/* Perfil de `username` visto por `viewerId`, con la relación entre ambos y los bloqueos. Un bloqueo en cualquier
   sentido cuenta como «otro» aunque fueran amigos. null si no existe o no está verificado.
   Con `preview` («Ver como visitante»), el dueño ve su propio perfil como un desconocido o como un amigo: se simula el
   visitante y se aplica la misma privacidad. Solo vale para el propio perfil; en uno ajeno se ignora. */
export async function loadProfilePage(
  viewerId: string,
  username: string,
  opts: { preview?: ProfilePreview | null; now?: Date } = {},
): Promise<ProfilePage | null> {
  await connectDB();
  const u = await User.findOne({ usernameLower: username.toLowerCase(), verified: true })
    .select("username displayName pronouns location bio avatarId lookingForGroup favoriteSystems playingSince privacy createdAt banner bannerImageId bannerAnimated bannerFocus featuredCharacters")
    .lean<UserDoc>();
  if (!u) return null;
  const ownerId = String(u._id);

  const self = ownerId === viewerId;
  const preview = self ? (opts.preview ?? null) : null;
  const noBlock = { byMe: false, byThem: false, any: false };
  let relation: Relation;
  let block: { byMe: boolean; byThem: boolean; any: boolean };
  if (preview) [relation, block] = [preview === "friend" ? "friend" : "none", noBlock];
  else if (self) [relation, block] = ["none", noBlock];
  else [relation, block] = await Promise.all([relationBetween(viewerId, ownerId), blockStatus(viewerId, ownerId)]);
  const viewer: Viewer = preview
    ? (preview === "friend" ? "friend" : "other")
    : self ? "self" : relation === "friend" && !block.any ? "friend" : "other";

  const privacy = privacyOf(u.privacy);
  const seeCharacters = canSee(privacy.characters, viewer);
  const seeFriends = canSee(privacy.friends, viewer);
  const characterFilter = { owner: u._id, ...(viewer === "self" ? {} : { status: { $ne: "npc" } }) };
  // Un visitante real no ve en la lista de amigos a nadie con quien tenga un bloqueo (en cualquier sentido)
  const hiddenFriends = seeFriends && !self ? new Set(await blockedIdsOf(viewerId)) : new Set<string>();

  // Los contadores salen de lo mismo que se lista: el visitante cuenta solo lo que puede ver
  // Destacados: con la misma privacidad que la galería, nunca PNJ y en el orden que eligió
  const featuredIds = (u.featuredCharacters ?? []).map(String);
  const [characterCount, characters, friendList, featuredRows] = await Promise.all([
    seeCharacters ? Character.countDocuments(characterFilter) : null,
    seeCharacters ? characterCards(characterFilter) : null,
    seeFriends ? friendCards(ownerId, hiddenFriends) : null,
    seeCharacters && featuredIds.length ? characterCards({ owner: u._id, status: { $ne: "npc" }, _id: { $in: featuredIds } }) : [],
  ]);
  const featured = seeCharacters
    ? featuredIds.flatMap((id) => featuredRows.filter((c) => c.id === id))
    : null;

  // Portada: el personaje que eligió (es una elección pública, así que se ve aunque sus personajes sean privados; el
  // formulario lo avisa al elegirlo) o, con «rotar», un retrato de los personajes que el visitante puede ver, el mismo
  // durante todo el día (`bannerSeed`)
  const banner = bannerOf(u.banner);
  let bannerUrl: string | null = null;
  // Imagen propia: como un personaje elegido, es una elección pública y la ve cualquiera que vea el perfil
  if (banner === BANNER_CUSTOM) bannerUrl = u.bannerImageId ? avatarOf(u.bannerImageId) : null;
  else if (banner !== BANNER_NONE && banner !== BANNER_ROTATE) {
    const chosen = await Character.findOne({ _id: banner, owner: u._id }).select("portraitId presetPortrait").lean();
    bannerUrl = chosen ? characterPortraitUrl(chosen) : null;
  }
  if (banner === BANNER_ROTATE || (banner !== BANNER_NONE && !bannerUrl)) {
    const pool = (characters ?? [])
      // Solo retratos subidos: los del catálogo se repiten entre usuarios
      .filter((c) => c.portraitUrl?.startsWith("/api/images/") && c.status !== "npc")
      .sort((a, b) => a.id.localeCompare(b.id));
    bannerUrl = stablePick(pool, bannerSeed(ownerId, preview ? `preview-${preview}` : viewerId, opts.now))?.portraitUrl ?? null;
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
    friendCount: friendList ? friendList.length : null,
    characterCount,
    characters,
    featured,
    friends: friendList ? friendList.slice(0, PROFILE_LIST_LIMIT) : null,
    bannerUrl,
    bannerFocus: bannerFocusOf(u.bannerFocus),
    // Solo cuenta si la portada que se ve es la imagen propia (un GIF): se oculta con «reducir movimiento»
    bannerAnimated: banner === BANNER_CUSTOM && !!u.bannerImageId && !!u.bannerAnimated,
    preview,
  };
}

// Tarjetas de la galería: los más recientes primero (los PNJ, que son del DM, solo los ve su dueño)
async function characterCards(filter: Record<string, unknown>): Promise<ProfileCharacter[]> {
  const rows = await Character.find(filter)
    .select("name systemId status portraitId presetPortrait sheet.species sheet.lineage sheet.classes sheet.classesSummary")
    .sort({ updatedAt: -1 })
    .limit(PROFILE_LIST_LIMIT)
    .lean();
  return rows.map((c) => {
    const s = c.sheet ?? {};
    return {
      id: String(c._id),
      name: c.name,
      portraitUrl: characterPortraitUrl(c),
      species: s.species?.name ? speciesLabel(s.species.name, s.lineage?.name) : "",
      classes: classesOf(s).flatMap((k) => (k.class?.name
        ? [{ name: k.class.name, level: k.level ?? 0, icon: k.class.ref?.key ? bareName(k.class.ref.key) : null }]
        : [])),
      systemName: rpgSystems.find((r) => r.id === c.systemId)?.name ?? c.systemId,
      status: c.status,
    };
  });
}

/* Amigos del perfil (los de las amistades aceptadas más recientes), sin cuentas borradas ni las personas de `hidden`.
   Devuelve la lista entera revisada: el contador es su longitud y se muestran los primeros PROFILE_LIST_LIMIT. */
async function friendCards(ownerId: string, hidden: Set<string>): Promise<UserCard[]> {
  const rows = await Friendship.find({ status: "accepted", $or: [{ requester: ownerId }, { recipient: ownerId }] })
    .select("requester recipient")
    .sort({ updatedAt: -1 })
    .limit(FRIEND_SCAN_LIMIT)
    .lean();
  const ids = rows
    .map((r) => (String(r.requester) === ownerId ? String(r.recipient) : String(r.requester)))
    .filter((id) => !hidden.has(id));
  const users = await User.find({ _id: { $in: ids } }).select("username displayName avatarId").lean<UserDoc[]>();
  const byId = new Map(users.map((x) => [String(x._id), x]));
  return ids.flatMap((id) => {
    const x = byId.get(id);
    return x ? [{ id, username: x.username, displayName: x.displayName || x.username, avatarUrl: avatarOf(x.avatarId) }] : [];
  });
}
