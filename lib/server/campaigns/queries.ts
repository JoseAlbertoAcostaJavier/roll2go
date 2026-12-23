import "server-only";
// Datos de las páginas de campañas. Las de una campaña reciben lo que da getCampaignAccess (que ya ha comprobado que
// quien mira es miembro): la campaña y si es el DM.
import { Types } from "mongoose";
import { connectDB } from "@/lib/models/mongodb";
import { Campaign } from "@/lib/models/Campaign";
import { CampaignInvite } from "@/lib/models/CampaignInvite";
import { CampaignLogEntry } from "@/lib/models/CampaignLogEntry";
import { Character } from "@/lib/models/Character";
import { loadUserCards } from "@/lib/server/account/userCards";
import type { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { joinReasons } from "@/lib/server/campaigns/campaignEligibility";
import { booksByIds, sharedBooksOf, visibleBooksOf } from "@/lib/server/catalog/books";
import { isValidId } from "@/lib/server/ids";
import { blockedIdsOf } from "@/lib/server/social/blocks";
import { friendIdsOf } from "@/lib/server/social/friends";
import { system as rpgSystems } from "@/lib/utils/systems";
import { escapeRegex } from "@/lib/utils/utils";
import { classesOf } from "@/lib/rules/dnd2024/sheet/upgrade";
import type { MyCampaignCharacter } from "@/lib/shared/campaignViews";
import { characterPortraitUrl } from "@/lib/shared/defaultPortraits";

type AccessCampaign = Awaited<ReturnType<typeof getCampaignAccess>>["campaign"];

export type CampaignFilters = {
  q: string;
  owner: "all" | "mine" | "others";
  status: "active" | "inactive" | "all";
  sort: "recent" | "new" | "name";
  /** Solo las de este sistema (id ya validado con `systemParam`). */
  system?: string | null;
};

// «Mis campañas»: siempre solo las campañas de las que el usuario es miembro, y las invitaciones que le han enviado
export async function listMyCampaigns(userId: string, { q, owner, status, sort, system }: CampaignFilters) {
  await connectDB();

  const filter: Record<string, unknown> = { members: userId };
  if (owner === "mine") filter.owner = userId;
  if (owner === "others") filter.owner = { $ne: userId };
  if (status !== "all") filter.status = status;
  if (system) filter.systemId = system;
  if (q) filter.name = { $regex: escapeRegex(q), $options: "i" };

  const sortBy: Record<string, 1 | -1> =
    sort === "name" ? { name: 1 } : sort === "new" ? { createdAt: -1 } : { updatedAt: -1 };

  // Contadores de los chips «Todas · Dirijo · Juego»: con los demás filtros, pero sin el de rol
  const { owner: _ignored, ...withoutOwner } = filter;
  void _ignored;

  // Campañas, invitaciones pendientes que te han enviado y contadores, a la vez
  const [campaigns, invites, total, mineCount] = await Promise.all([
    Campaign.find(filter)
      .select("name systemId status owner members imageId logoId shortDescription nextSession")
      .sort(sortBy)
      .collation({ locale: "es", strength: 2 }) // ordena por nombre sin distinguir mayúsculas ni tildes
      .limit(100)
      .lean(),
    CampaignInvite.find({ user: userId }).sort({ createdAt: -1 }).limit(20).lean(),
    Campaign.countDocuments(withoutOwner),
    Campaign.countDocuments({ ...withoutOwner, owner: userId }),
  ]);
  // Inactivas: una pestaña más del filtro único de «Mis campañas» (auditoría UI/UX 30-11, CAMP-06)
  const inactiveTotal = await Campaign.countDocuments({ members: userId, status: "inactive" });
  const counts = { all: total, mine: mineCount, others: total - mineCount, inactive: inactiveTotal };
  // Si no tienes ninguna activa, cuántas inactivas tienes (para ofrecer verlas en el estado vacío)
  const inactiveCount = status === "active" && total === 0
    ? await Campaign.countDocuments({ members: userId, status: "inactive" })
    : 0;

  // Tu personaje en cada campaña (el primero aprobado) y, en las que diriges, las solicitudes por aprobar
  const ids = campaigns.map((c) => c._id);
  const dmIds = campaigns.filter((c) => String(c.owner) === userId).map((c) => c._id);
  const [myCharacters, pending] = await Promise.all([
    Character.find({ owner: userId, campaign: { $in: ids } })
      .select("name campaign campaignStatus portraitId presetPortrait sheet.species.name sheet.classes.name sheet.classes.level sheet.classesSummary")
      .sort({ createdAt: 1 })
      .lean(),
    dmIds.length
      ? Character.aggregate<{ _id: unknown; n: number }>([
          { $match: { campaign: { $in: dmIds }, campaignStatus: "pending" } },
          { $group: { _id: "$campaign", n: { $sum: 1 } } },
        ])
      : Promise.resolve([]),
  ]);
  const characterByCampaign = new Map<string, MyCampaignCharacter>();
  for (const ch of myCharacters ?? []) {
    const key = String(ch.campaign);
    const current = characterByCampaign.get(key);
    // Un aprobado gana a una solicitud pendiente
    if (current && !current.pending) continue;
    characterByCampaign.set(key, {
      id: String(ch._id),
      name: ch.name,
      summary: summaryOf(ch.sheet ?? {}),
      portraitUrl: characterPortraitUrl(ch),
      pending: ch.campaignStatus === "pending",
    });
  }
  const pendingByCampaign = new Map((pending ?? []).map((p) => [String(p._id), p.n] as const));

  // DM de cada campaña, campañas de las invitaciones y quién invita
  const [ownerCards, inviteCampaigns, inviterCards] = await Promise.all([
    loadUserCards(campaigns.map((c) => c.owner)),
    Campaign.find({ _id: { $in: invites.map((i) => i.campaign) } }).select("name systemId").lean(),
    loadUserCards(invites.map((i) => i.invitedBy)),
  ]);
  const inviteCampaignById = new Map(inviteCampaigns.map((c) => [String(c._id), c] as const));
  const inviteData = invites.flatMap((i) => {
    const c = inviteCampaignById.get(String(i.campaign));
    if (!c) return [];
    const inviter = inviterCards.get(String(i.invitedBy));
    return [{
      id: String(i._id),
      campaignName: c.name,
      systemName: rpgSystems.find((s) => s.id === c.systemId)?.name ?? c.systemId,
      inviter: inviter ? { displayName: inviter.displayName, avatarUrl: inviter.avatarUrl } : null,
    }];
  });

  return { campaigns, ownerCards, invites: inviteData, counts, inactiveCount, characterByCampaign, pendingByCampaign };
}


// Lo que muestra la tarjeta de una campaña de «Mis campañas» (también la portada)
export function campaignCardOf(
  c: Awaited<ReturnType<typeof listMyCampaigns>>["campaigns"][number],
  userId: string,
  extra?: { character?: MyCampaignCharacter | null; pending?: number },
) {
  const next = c.nextSession?.at ? new Date(c.nextSession.at) : null;
  return {
    id: String(c._id),
    name: c.name,
    systemId: c.systemId as string,
    systemName: rpgSystems.find((r) => r.id === c.systemId)?.name ?? c.systemId,
    status: c.status as string,
    imageId: c.imageId ? String(c.imageId) : null,
    logoId: c.logoId ? String(c.logoId) : null,
    shortDescription: c.shortDescription ?? "",
    players: Math.max(0, (c.members?.length ?? 1) - 1), // sin contar al DM
    mine: String(c.owner) === userId,
    character: extra?.character ?? null,
    pending: extra?.pending ?? 0,
    // Solo si es futura: una sesión ya pasada no se anuncia
    nextSessionAt: next && next.getTime() > Date.now() ? next.toISOString() : null,
  };
}

/* Lo que necesita la cabecera común de la campaña: cuántos personajes hay (aprobados), cuántos esperan al DM (solo
   para el DM) y tu personaje aprobado, para el acceso directo «Mi ficha». */
export async function campaignHeader(campaign: AccessCampaign, userId: string, isDm: boolean) {
  const nsAt = (campaign.nextSession as { at?: Date } | undefined)?.at;
  const [approved, pending, mine] = await Promise.all([
    Character.countDocuments({ campaign: campaign._id, campaignStatus: { $ne: "pending" } }),
    isDm ? Character.countDocuments({ campaign: campaign._id, campaignStatus: "pending" }) : Promise.resolve(0),
    Character.findOne({ campaign: campaign._id, owner: userId, campaignStatus: { $ne: "pending" } })
      .select("_id name")
      .sort({ createdAt: 1 })
      .lean(),
  ]);
  return {
    characters: approved,
    pending,
    myCharacter: mine ? { id: String(mine._id), name: mine.name as string } : null,
    // Próxima sesión, con el mismo margen que el resumen (unas horas por si se está jugando ahora)
    nextSessionAt: nsAt && new Date(nsAt).getTime() > Date.now() - 6 * 60 * 60 * 1000 ? new Date(nsAt).toISOString() : null,
  };
}

/* Resumen de una campaña: participantes (el DM primero), libros permitidos, la próxima sesión con las respuestas, la
   sesión 0, el grupo de personajes y, solo para el DM, sus notas privadas. */
export async function campaignOverview(campaign: AccessCampaign, isDm: boolean, userId?: string) {
  // Las notas privadas solo se cargan de la base de datos si eres el DM
  const notes = isDm
    ? ((await Campaign.findById(campaign._id).select("+privateNotes").lean())?.privateNotes as string | undefined)
    : undefined;

  const ownerId = String(campaign.owner);
  const cards = await loadUserCards(campaign.members);
  const people = [...cards.values()].sort(
    (a, b) => Number(b.id === ownerId) - Number(a.id === ownerId) || a.displayName.localeCompare(b.displayName, "es"),
  );
  const sharedBooks = campaign.sharedBooks?.length ? (await sharedBooksOf(campaign)).map((b) => ({ id: b.id, name: b.name })) : [];
  const bookNames = campaign.restrictBooks
    ? (await booksByIds(campaign.allowedBooks as string[])).map((b) => b.name)
    : null;

  // Próxima sesión: solo si es futura (con unas horas de margen, por si se está jugando ahora mismo)
  const ns = campaign.nextSession as
    | { at: Date; place?: string; note?: string; rsvp?: { user: unknown; answer: "yes" | "maybe" | "no" }[] }
    | undefined;
  const nextSession = ns?.at && new Date(ns.at).getTime() > Date.now() - 6 * 60 * 60 * 1000
    ? {
        at: new Date(ns.at).toISOString(),
        place: ns.place ?? "",
        note: ns.note ?? "",
        rsvp: (ns.rsvp ?? [])
          .filter((r) => cards.has(String(r.user)))
          .map((r) => ({ userId: String(r.user), answer: r.answer })),
      }
    : null;
  const hadSession = !!ns?.at && !nextSession; // la sesión fijada ya pasó

  const safety = {
    tone: (campaign.safety?.tone as string | undefined) ?? "",
    lines: (campaign.safety?.lines as string | undefined) ?? "",
    veils: (campaign.safety?.veils as string | undefined) ?? "",
  };

  // Grupo: personajes aprobados, los del que mira primero
  const party = (
    await Character.find({ campaign: campaign._id, campaignStatus: { $ne: "pending" } })
      .select("name owner portraitId presetPortrait sheet.species.name sheet.classes.name sheet.classes.level sheet.classesSummary")
      .sort({ createdAt: 1 })
      .lean()
  ) ?? [];
  const partyRows = party
    .map((c) => ({
      id: String(c._id),
      name: c.name as string,
      summary: summaryOf(c.sheet ?? {}),
      level: classesOf(c.sheet ?? {}).reduce((sum, k) => sum + (k.level ?? 0), 0),
      portraitUrl: characterPortraitUrl(c),
      player: cards.get(String(c.owner))?.displayName ?? null,
      isOwn: userId ? String(c.owner) === userId : false,
    }))
    .sort((a, b) => Number(b.isOwn) - Number(a.isOwn));

  // Lo que espera al DM: personajes por aprobar y jugadores que aún no tienen personaje en la campaña
  const pending = isDm ? await Character.countDocuments({ campaign: campaign._id, campaignStatus: "pending" }) : 0;
  // El jugador que ya presentó un personaje y espera respuesta no «carece» de personaje
  const myPending = !isDm && userId
    ? (await Character.exists({ campaign: campaign._id, owner: userId, campaignStatus: "pending" })) !== null
    : false;
  const withCharacter = new Set(party.map((c) => String(c.owner)));
  const withoutCharacter = people.filter((p) => p.id !== ownerId && !withCharacter.has(p.id)).map((p) => p.displayName);

  return {
    notes, ownerId, people, bookNames, sharedBooks, nextSession, hadSession, safety, party: partyRows, pending, myPending, withoutCharacter,
  };
}

// «Especie Clase N»; con multiclase, «Especie Clase N / Clase M»
function summaryOf(sheet: Parameters<typeof classesOf>[0] & { species?: { name?: string } }) {
  const classes = classesOf(sheet)
    .filter((c) => c.class?.name)
    .map((c) => `${c.class.name}${c.level ? ` ${c.level}` : ""}`)
    .join(" / ");
  return [sheet.species?.name, classes].filter(Boolean).join(" ");
}

/* Personajes de una campaña: el DM ve también las solicitudes pendientes; el resto, los aprobados y sus propias
   solicitudes (pendientes primero). Si la campaña admite personajes externos, también los propios que se pueden
   añadir: del mismo sistema y sin campaña, cada uno con su elegibilidad. */
export async function listCampaignCharacters(campaign: AccessCampaign, userId: string, isDm: boolean) {
  // Mismo criterio que el creador y la ruta de solicitud
  const rules = {
    allowed: campaign.characters?.allowed === true,
    internal: campaign.characters?.internal === true,
    external: campaign.characters?.external === true,
  };

  const visible = isDm ? {} : { $or: [{ campaignStatus: { $ne: "pending" } }, { owner: userId }] };
  const found = await Character.find({ campaign: campaign._id, ...visible })
    .select("name owner status portraitId presetPortrait campaignStatus sheet.species.name sheet.classes.name sheet.classes.level sheet.classesSummary")
    .sort({ createdAt: 1 })
    .lean();
  // Pendientes primero (sort es estable: dentro de cada grupo se mantiene el orden de creación)
  found.sort((a, b) => Number(b.campaignStatus === "pending") - Number(a.campaignStatus === "pending"));

  const ownerCards = await loadUserCards(found.map((c) => c.owner));
  const characters = found.map((c) => {
    const owner = ownerCards.get(String(c.owner));
    return {
      id: String(c._id),
      name: c.name,
      portraitUrl: characterPortraitUrl(c),
      summary: summaryOf(c.sheet ?? {}),
      status: c.status ?? "active",
      pending: c.campaignStatus === "pending",
      owner: owner ? { username: owner.username, displayName: owner.displayName } : null,
      isOwn: String(c.owner) === userId,
    };
  });

  const canAdd = rules.allowed && rules.external;
  let addable: { id: string; name: string; summary: string; reason: string | null }[] = [];
  if (canAdd) {
    const mine = await Character.find({ owner: userId, systemId: campaign.systemId, campaign: { $exists: false } })
      .select("name systemId sheet")
      .sort({ name: 1 })
      .collation({ locale: "es", strength: 2 })
      .lean();
    const reasons = await joinReasons(
      userId,
      mine.map((c) => ({ campaign, character: { systemId: c.systemId, sheet: c.sheet } })),
    );
    addable = mine.map((c, i) => ({ id: String(c._id), name: c.name, summary: summaryOf(c.sheet ?? {}), reason: reasons[i] }));
  }

  return { rules, canAdd, characters, addable };
}

/* Participantes de una campaña (el DM primero y después por orden alfabético) y, solo para el DM, el enlace de
   invitación, los bloqueados de la campaña, las invitaciones pendientes y los amigos que se pueden invitar. */
export async function listMembers(campaign: AccessCampaign, userId: string, isDm: boolean) {
  const ownerId = String(campaign.owner);
  const memberIds: string[] = campaign.members.map(String);

  let invite: { code: string | null; expiresAt: string | null } = { code: null, expiresAt: null };
  let bannedIds: string[] = [];
  let pendingIds: string[] = [];
  let eligibleIds: string[] = [];
  if (isDm) {
    const c = await Campaign.findById(campaign._id).select("+inviteCode +inviteExpires banned").lean();
    const valid = !!c?.inviteCode && (!c.inviteExpires || c.inviteExpires > new Date());
    invite = {
      code: valid ? c.inviteCode : null,
      expiresAt: valid && c.inviteExpires ? c.inviteExpires.toISOString() : null,
    };
    bannedIds = (c?.banned ?? []).map(String);
    const pending = await CampaignInvite.find({ campaign: campaign._id }).sort({ createdAt: -1 }).select("user").lean();
    pendingIds = pending.map((p) => String(p.user));

    const [friendIds, hiddenIds] = await Promise.all([friendIdsOf(userId), blockedIdsOf(userId)]);
    const taken = new Set([...memberIds, ...bannedIds, ...pendingIds, ...hiddenIds]);
    eligibleIds = friendIds.filter((f) => !taken.has(f));
  }

  // Personajes de cada participante (las solicitudes pendientes solo las ven el DM y su dueño)
  const chars = await Character.find({
    campaign: campaign._id,
    ...(isDm ? {} : { $or: [{ campaignStatus: { $ne: "pending" } }, { owner: userId }] }),
  })
    .select("name owner campaignStatus")
    .sort({ createdAt: 1 })
    .lean();
  const charactersByOwner = new Map<string, { id: string; name: string; pending: boolean }[]>();
  for (const ch of chars ?? []) {
    const key = String(ch.owner);
    const list = charactersByOwner.get(key) ?? [];
    list.push({ id: String(ch._id), name: ch.name as string, pending: ch.campaignStatus === "pending" });
    charactersByOwner.set(key, list);
  }

  const cards = await loadUserCards([...memberIds, ...bannedIds, ...pendingIds, ...eligibleIds]);
  const friends = eligibleIds
    .map((f) => cards.get(f))
    .filter((u) => !!u)
    .map((u) => ({ username: u.username, displayName: u.displayName, avatarUrl: u.avatarUrl }))
    .sort((a, b) => a.displayName.localeCompare(b.displayName, "es"));

  const people = memberIds
    .map((mid) => ({ id: mid, card: cards.get(mid) }))
    .sort(
      (a, b) =>
        Number(b.id === ownerId) - Number(a.id === ownerId) ||
        (a.card?.displayName ?? "").localeCompare(b.card?.displayName ?? "", "es"),
    );

  return { ownerId, invite, bannedIds, pendingIds, friends, people, cards, charactersByOwner };
}

export const LOG_PAGE_SIZE = 10;

export type LogView = "all" | "sessions" | "mine";

// Lo que puede ver cada uno: el DM, todas; un jugador, las públicas y las suyas (esto lo decide el servidor)
const visibleLog = (userId: string, isDm: boolean) => (isDm ? {} : { $or: [{ visibility: "public" }, { author: userId }] });

/* Notas del diario. view: "all" (todas, de la más reciente a la más antigua), "sessions" (solo los resúmenes de
   sesión, por número de sesión) o "mine" (las que has escrito tú). Con `sessionId`, solo ese resumen y las notas
   ligadas a él: lo que pasó en esa sesión, primero el resumen y luego las notas en orden. */
export async function listLogEntries(
  campaign: AccessCampaign,
  userId: string,
  isDm: boolean,
  view: LogView,
  page: number,
  sessionId?: string,
) {
  const bySession = sessionId && isValidId(sessionId) ? sessionId : null;
  const filter = bySession
    ? { campaign: campaign._id, $and: [visibleLog(userId, isDm), { $or: [{ _id: bySession }, { relatedSession: bySession }] }] }
    : {
        campaign: campaign._id,
        ...visibleLog(userId, isDm),
        ...(view === "sessions" ? { kind: "session" } : view === "mine" ? { author: userId } : {}),
      };
  const sort: Record<string, 1 | -1> = bySession
    ? { kind: -1, createdAt: 1 } // «session» va antes que «note»
    : view === "sessions" ? { sessionNumber: -1, playedAt: -1, createdAt: -1 } : { createdAt: -1 };

  const [total, sessions] = await Promise.all([
    CampaignLogEntry.countDocuments(filter),
    CampaignLogEntry.countDocuments({ campaign: campaign._id, ...visibleLog(userId, isDm), kind: "session" }),
  ]);
  const pages = Math.max(1, Math.ceil(total / LOG_PAGE_SIZE));
  const entries = await CampaignLogEntry.find(filter)
    .sort(sort)
    .skip((page - 1) * LOG_PAGE_SIZE)
    .limit(LOG_PAGE_SIZE)
    .lean();

  const authors = await loadUserCards(entries.map((e) => e.author));

  // Cronología: todos los resúmenes de sesión visibles, de la primera a la última, con la página de la vista
  // «Sesiones» en la que sale cada uno (esa vista los ordena de la última a la primera)
  const sessionRows = await CampaignLogEntry.find({ campaign: campaign._id, ...visibleLog(userId, isDm), kind: "session" })
    .sort({ sessionNumber: -1, playedAt: -1, createdAt: -1 })
    .select("title sessionNumber playedAt createdAt")
    .limit(500)
    .lean();
  // Cuántas notas visibles tiene cada sesión
  const counts = await CampaignLogEntry.aggregate<{ _id: unknown; n: number }>([
    // aggregate no convierte los ids como find: el autor va como ObjectId
    {
      $match: {
        campaign: campaign._id,
        relatedSession: { $exists: true },
        ...(isDm ? {} : { $or: [{ visibility: "public" }, { author: new Types.ObjectId(userId) }] }),
      },
    },
    { $group: { _id: "$relatedSession", n: { $sum: 1 } } },
  ]);
  const noteCount = new Map(counts.map((c) => [String(c._id), c.n]));
  const timeline = sessionRows
    .map((e) => ({
      id: String(e._id),
      title: e.title as string,
      number: (e.sessionNumber as number | undefined) ?? null,
      playedAt: new Date((e.playedAt ?? e.createdAt) as Date).toISOString(),
      notes: noteCount.get(String(e._id)) ?? 0,
    }))
    .reverse();
  // La sesión filtrada, si existe y se ve (si no, la página lo dice)
  const focused = bySession ? (timeline.find((t) => t.id === bySession) ?? null) : null;

  return { pages, entries, authors, sessions, timeline, focused, filtered: !!bySession };
}

/** El último resumen de sesión que puede ver quien mira (para «Previamente en…» del resumen de la campaña). */
export async function latestSessionSummary(campaign: AccessCampaign, userId: string, isDm: boolean) {
  const entry = await CampaignLogEntry.findOne({ campaign: campaign._id, kind: "session", ...visibleLog(userId, isDm) })
    .sort({ sessionNumber: -1, playedAt: -1, createdAt: -1 })
    .select("title content sessionNumber playedAt createdAt author")
    .lean();
  if (!entry) return null;
  return {
    id: String(entry._id),
    title: entry.title as string,
    content: entry.content as string,
    sessionNumber: (entry.sessionNumber as number | undefined) ?? null,
    playedAt: entry.playedAt ? new Date(entry.playedAt).toISOString() : new Date(entry.createdAt).toISOString(),
  };
}

/** Número que toca a la siguiente sesión: el mayor escrito más uno (1 si no hay ninguno). */
export async function nextSessionNumber(campaign: AccessCampaign) {
  const last = await CampaignLogEntry.findOne({ campaign: campaign._id, kind: "session", sessionNumber: { $exists: true } })
    .sort({ sessionNumber: -1 })
    .select("sessionNumber")
    .lean();
  return typeof last?.sessionNumber === "number" ? last.sessionNumber + 1 : 1;
}

// Una nota del diario para editarla: solo la ve aquí su autor (si no, null)
/** Resúmenes de sesión que quien escribe puede elegir para ligar una nota (el más reciente primero). */
export async function sessionOptions(campaign: AccessCampaign, userId: string, isDm: boolean) {
  const rows = await CampaignLogEntry.find({ campaign: campaign._id, kind: "session", ...visibleLog(userId, isDm) })
    .sort({ sessionNumber: -1, playedAt: -1, createdAt: -1 })
    .select("title sessionNumber")
    .limit(500)
    .lean();
  return rows.map((r) => ({
    id: String(r._id),
    label: `${typeof r.sessionNumber === "number" ? `Sesión ${r.sessionNumber}` : "Sesión"} · ${r.title as string}`,
  }));
}

export async function logEntryForEdit(campaignId: string, entryId: string, userId: string) {
  if (!isValidId(entryId)) return null;
  return CampaignLogEntry.findOne({ _id: entryId, campaign: campaignId, author: userId }).lean();
}

/* La campaña para el formulario de edición, con las notas privadas (solo el DM: si no, null), y los libros que se
   pueden elegir: los que ve el DM y, aunque ya no los vea, los que ya estaban aprobados. */
export async function campaignForEdit(campaignId: string, userId: string) {
  const full = await Campaign.findOne({ _id: campaignId, owner: userId }).select("+privateNotes").lean();
  if (!full) return null;

  const visible = await visibleBooksOf(userId, full.systemId); // el sistema no cambia al editar
  const approved = await booksByIds((full.allowedBooks ?? []) as string[]);
  const books = [...new Map([...visible, ...approved].map((b) => [b.id, b])).values()];
  return { campaign: full, books };
}
