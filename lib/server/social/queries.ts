import "server-only";
// Datos de la página social y del buscador de usuarios
import { connectDB } from "@/lib/models/mongodb";
import { Block } from "@/lib/models/Block";
import { Friendship } from "@/lib/models/Friendship";
import { User } from "@/lib/models/User";
import { loadUserCards } from "@/lib/server/account/userCards";
import { fail, type Result } from "@/lib/server/result";
import { blockedIdsOf } from "@/lib/server/social/blocks";
import { relationOf, relationsWith, type Relation } from "@/lib/server/social/friends";
import { escapeRegex } from "@/lib/utils/utils";

/** `lookingForGroup`: ha marcado «Buscando grupo» en su perfil. En listas (Social, buscador) solo se indica de los
    amigos: «Buscando grupo» no sirve para descubrir a desconocidos (sí se ve al visitar su perfil). */
export type SocialPerson = {
  username: string; displayName: string; avatarUrl: string | null; relation: Relation; lookingForGroup: boolean;
  /** Juegos favoritos: son públicos en el perfil (no dependen de la privacidad), así que pueden mostrarse en el buscador. */
  favoriteSystems?: string[];
};

/* Usuarios verificados cuyo @usuario o nombre visible empieza por `q` (nunca por correo), sin ti ni nadie con quien
   haya un bloqueo, con tu relación con cada uno. Como mucho 8. Si busca grupo solo se dice de tus amigos. */
export async function searchUsers(meId: string, q: string): Promise<Result<{ users: SocialPerson[] }>> {
  try {
    await connectDB();
    const prefix = new RegExp("^" + escapeRegex(q));
    const hidden = await blockedIdsOf(meId); // bloqueados en cualquier dirección
    const users = await User.find({
      verified: true,
      _id: { $nin: [meId, ...hidden] },
      $or: [{ usernameLower: prefix }, { displayNameLower: prefix }],
    })
      .select("username displayName avatarId lookingForGroup favoriteSystems")
      .sort({ usernameLower: 1 })
      .limit(8)
      .lean();

    const relations = await relationsWith(meId, users.map((u) => String(u._id)));
    return {
      ok: true,
      users: users.map((u) => {
        const relation = relations.get(String(u._id)) ?? "none";
        return {
          username: u.username,
          displayName: u.displayName || u.username,
          avatarUrl: u.avatarId ? `/api/images/${u.avatarId}` : null,
          relation,
          lookingForGroup: relation === "friend" && !!u.lookingForGroup,
          favoriteSystems: Array.isArray(u.favoriteSystems) ? u.favoriteSystems.slice(0, 6) : [],
        };
      }),
    };
  } catch (err) {
    console.error("Error en la búsqueda de usuarios:", err);
    return fail(500, "No se pudo buscar. Inténtalo de nuevo.");
  }
}

/* Página social: amigos y solicitudes (las 300 más recientes, sin cuentas borradas), los usuarios que has
   bloqueado (los 200 más recientes) y si tú buscas grupo. */
export async function socialOverview(meId: string) {
  await connectDB();
  const rows = await Friendship.find({ $or: [{ requester: meId }, { recipient: meId }] })
    .sort({ updatedAt: -1 })
    .limit(300)
    .lean();
  const otherIds = rows.map((r) => (String(r.requester) === meId ? String(r.recipient) : String(r.requester)));
  const users = await User.find({ _id: { $in: otherIds } }).select("username displayName avatarId lookingForGroup").lean();
  const byId = new Map(users.map((u) => [String(u._id), u] as const));

  const people: SocialPerson[] = [];
  rows.forEach((r, i) => {
    const u = byId.get(otherIds[i]);
    if (!u) return; // cuenta borrada
    people.push({
      username: u.username,
      displayName: u.displayName || u.username,
      avatarUrl: u.avatarId ? `/api/images/${u.avatarId}` : null,
      relation: relationOf(meId, r),
      lookingForGroup: r.status === "accepted" && !!u.lookingForGroup,
    });
  });

  const blocks = await Block.find({ blocker: meId }).sort({ createdAt: -1 }).limit(200).lean();
  const blockedCards = await loadUserCards(blocks.map((b) => b.blocked));
  const blockedUsers = blocks.map((b) => blockedCards.get(String(b.blocked))).filter((u) => !!u);
  const me = await User.findById(meId).select("lookingForGroup favoriteSystems").lean<{ lookingForGroup?: boolean; favoriteSystems?: string[] }>();
  return { people, blockedUsers, lookingForGroup: !!me?.lookingForGroup, favoriteSystems: me?.favoriteSystems ?? [] };
}
