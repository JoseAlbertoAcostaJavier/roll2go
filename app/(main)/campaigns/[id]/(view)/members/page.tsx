import Link from "next/link";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import ExpelMember from "@/app/components/campaigns/ExpelMember";
import InvitePlayers from "@/app/components/campaigns/InvitePlayers";
import type { FriendOption } from "@/app/components/campaigns/InviteFriends";
import UserLink from "@/app/components/ui/UserLink";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { MAX_MEMBERS } from "@/lib/server/campaigns/members";
import { listMembers } from "@/lib/server/campaigns/queries";

const heading = "mb-3 font-heading text-xl font-bold";
const list = "divide-y divide-line rounded-xl border border-line bg-surface";
const row = "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3";

export default async function CampaignMembersPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, campaign, isDm } = await getCampaignAccess(id);

  // Participantes (el DM primero) con sus personajes y, solo para el DM: enlace, bloqueados de la campaña,
  // invitaciones pendientes y amigos invitables
  const data = await listMembers(campaign, session.id, isDm);
  const { ownerId, invite, bannedIds, pendingIds, people, cards, charactersByOwner } = data;
  const friends: FriendOption[] = data.friends;

  return (
    <div className="space-y-8">
      <section aria-labelledby="people-title">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="people-title" className="font-heading text-xl font-bold">
            Participantes <span className="text-sm font-normal text-muted">({people.length} de {MAX_MEMBERS}, DM incluido)</span>
          </h2>
          {isDm && <InvitePlayers campaignId={id} campaignName={campaign.name} invite={invite} friends={friends} />}
        </div>
        <ul className={list}>
          {people.map(({ id: uid, card }) => {
            const isOwner = uid === ownerId;
            const isMe = uid === session.id;
            const chars = charactersByOwner.get(uid) ?? [];
            return (
              <li key={uid} className={row}>
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                  {card ? (
                    <UserLink user={card} size={36} crown={isOwner} showHandle />
                  ) : (
                    <span className="text-sm text-muted">Participante eliminado</span>
                  )}
                  {isOwner && <span className="rounded-full border border-line-strong px-2 py-0.5 text-xs font-semibold text-fg">DM</span>}
                  {isMe && <span className="text-xs text-muted">(tú)</span>}
                </span>

                {/* Con qué juega cada uno: lo primero que pregunta el DM antes de la sesión */}
                <span className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm sm:justify-end">
                  {chars.length > 0 ? (
                    chars.map((ch) => (
                      <Link key={ch.id} href={`/characters/${ch.id}`} className="inline-flex min-h-10 items-center font-semibold text-fg hover:underline">
                        {ch.name}
                        {ch.pending && <span className="font-normal text-muted"> (por aprobar)</span>}
                      </Link>
                    ))
                  ) : (
                    !isOwner && <span className="text-muted">Aún sin personaje</span>
                  )}
                </span>

                {/* El DM puede expulsar a los jugadores; un jugador solo puede abandonar él mismo */}
                {(isDm && !isOwner) || (!isDm && isMe) ? (
                  <span className={isDm ? "shrink-0" : "w-full text-right sm:w-auto"}>
                    {isDm && !isOwner && <ExpelMember campaignId={id} userId={uid} name={card?.displayName ?? "este participante"} />}
                    {!isDm && isMe && (
                      <ConfirmAction
                        url={`/api/campaigns/${id}/members/${uid}`}
                        label="Abandonar campaña"
                        question="¿Abandonar la campaña? Tus personajes se quedarán sin campaña."
                        confirmLabel="Sí, abandonar"
                        redirectTo="/campaigns"
                        tone="danger"
                      />
                    )}
                  </span>
                ) : null}
              </li>
            );
          })}
        </ul>
        {isDm && people.length <= 1 && (
          <p className="mt-3 text-sm text-muted">Todavía estás solo. Invita a tu grupo con un enlace o desde tus amigos.</p>
        )}
      </section>

      {isDm && pendingIds.length > 0 && (
        <section aria-labelledby="pending-inv-title">
          <h2 id="pending-inv-title" className={heading}>
            Invitaciones sin responder <span className="text-sm font-normal text-muted">({pendingIds.length})</span>
          </h2>
          <ul className={list}>
            {pendingIds.map((uid) => {
              const u = cards.get(uid);
              if (!u) return null;
              return (
                <li key={uid} className={row}>
                  <UserLink user={u} size={32} showHandle />
                  <ConfirmAction
                    url={`/api/campaigns/${id}/invites/${u.username}`}
                    label="Cancelar invitación"
                    question={`¿Cancelar la invitación a ${u.displayName}?`}
                    confirmLabel="Sí, cancelar"
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {isDm && bannedIds.length > 0 && (
        <section aria-labelledby="banned-title">
          <h2 id="banned-title" className={heading}>
            Bloqueados <span className="text-sm font-normal text-muted">({bannedIds.length})</span>
          </h2>
          <p className="mb-3 text-sm text-muted">Estas personas no pueden volver a unirse a la campaña.</p>
          <ul className={list}>
            {bannedIds.map((uid) => {
              const u = cards.get(uid);
              return (
                <li key={uid} className={row}>
                  {u ? <UserLink user={u} size={32} showHandle /> : <span className="text-sm text-muted">Cuenta eliminada</span>}
                  <ConfirmAction
                    url={`/api/campaigns/${id}/banned/${uid}`}
                    label="Desbloquear"
                    question={`¿Permitir que ${u?.displayName ?? "esta persona"} vuelva a unirse?`}
                    confirmLabel="Sí, desbloquear"
                  />
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
