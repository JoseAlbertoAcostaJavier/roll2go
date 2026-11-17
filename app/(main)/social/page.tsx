import type { Metadata } from "next";
import Link from "next/link";
import { Ban, ChevronDown, Search, Swords, UserPlus, Users } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import FriendActions from "@/app/components/social/FriendActions";
import PersonMenu from "@/app/components/social/PersonMenu";
import UserSearch from "@/app/components/social/UserSearch";
import LfgToggle from "@/app/components/social/LfgToggle";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import { requireUser } from "@/lib/server/auth/currentUser";
import type { Relation } from "@/lib/shared/users";
import { socialOverview, type SocialPerson } from "@/lib/server/social/queries";

export const metadata: Metadata = { title: "Social" };

// Fila de un jugador: avatar y nombre (enlace a su perfil, que ocupa la fila entera), si busca grupo y sus acciones.
// Las acciones habituales van a la vista (mensaje, aceptar…); eliminar y bloquear, en el menú «⋯».
function PersonRow({ p }: { p: SocialPerson }) {
  return (
    <li className="group relative flex items-center gap-3 px-4 py-3 transition-colors hover:bg-surface/60 has-[a:focus-visible]:bg-surface/60">
      <span className={`shrink-0 rounded-full p-0.5 ${p.lookingForGroup ? "bg-brand" : "bg-transparent"}`}>
        <Avatar url={p.avatarUrl} size={48} />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={`/users/${p.username}`}
          className="block truncate font-heading font-bold text-fg outline-none after:absolute after:inset-0 after:content-[''] focus-visible:underline"
        >
          {p.displayName}
        </Link>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted">
          <span className="truncate">@{p.username}</span>
          {p.lookingForGroup && (
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-soft">
              <Swords size={12} aria-hidden="true" /> Buscando grupo
            </span>
          )}
        </p>
      </div>
      {/* Por encima del enlace estirado de la fila */}
      <div className="relative z-10 flex shrink-0 items-center gap-1">
        <FriendActions username={p.username} initialRelation={p.relation} hideRemove compact align="start" />
        {p.relation === "friend" && <PersonMenu username={p.username} displayName={p.displayName} isFriend />}
      </div>
    </li>
  );
}

function PeopleList({ id, title, people, hint, accent = false }: {
  id: string; title: string; people: SocialPerson[]; hint?: string; accent?: boolean;
}) {
  if (people.length === 0) return null;
  return (
    <section aria-labelledby={id} className="mt-8">
      <div className="mb-3 flex items-baseline gap-2">
        <h2 id={id} className="font-heading text-lg font-bold text-fg">{title}</h2>
        <span className={`rounded-full px-2 py-px text-xs font-bold ${accent ? "bg-brand text-white" : "bg-surface text-muted"}`}>{people.length}</span>
      </div>
      {hint && <p className="-mt-1 mb-3 text-sm text-muted">{hint}</p>}
      <ul className={`divide-y divide-line overflow-hidden rounded-xl border bg-panel ${accent ? "border-brand-soft/40" : "border-line"}`}>
        {people.map((p) => <PersonRow key={p.username} p={p} />)}
      </ul>
    </section>
  );
}

/* Página Social: el círculo de juego del jugador. A la izquierda, el buscador y sus listas (solicitudes recibidas primero,
   destacadas, porque en móvil son lo primero que hay que ver; amigos; enviadas). A la derecha, según el contexto: tu propio
   «Buscando grupo», qué amigos buscan grupo (si tienes amigos), consejos para encontrar a tu grupo (si aún no tienes) y
   los usuarios bloqueados, plegados.
   Alcance de «Buscando grupo»: se ve en tu perfil (quien pueda visitarlo) y en la página Social de tus amigos. No sirve
   para descubrir a desconocidos: no hay lista pública y el buscador no lo indica salvo de tus amigos. */
export default async function SocialPage() {
  const me = await requireUser("/social");
  const { people, blockedUsers, lookingForGroup } = await socialOverview(me.id);
  const pick = (rel: Relation) => people.filter((p) => p.relation === rel);
  const friends = pick("friend");
  const lfg = friends.filter((f) => f.lookingForGroup);

  return (
    <div className="mx-auto max-w-280 px-4 py-8 sm:px-5 sm:py-10">
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-extrabold text-fg">Social</h1>
        <span aria-hidden="true" className="mt-2 block h-0.5 w-10 rounded-full bg-brand" />
        <p className="mt-3 text-muted">Tu círculo de juego: amigos, solicitudes y quién busca grupo.</p>
      </header>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0">
          <div className="rounded-xl border border-line bg-panel p-4 sm:p-5">
            <UserSearch />
          </div>

          <PeopleList id="incoming-title" title="Solicitudes recibidas" people={pick("incoming")} hint="Acepta para ver sus personajes y escribiros." accent />
          <PeopleList id="friends-title" title="Mis amigos" people={friends} />
          <PeopleList id="outgoing-title" title="Solicitudes enviadas" people={pick("outgoing")} />

          {people.length === 0 && (
            <div className="mt-8 rounded-xl border border-dashed border-line p-8 text-center sm:p-12">
              <Users size={28} className="mx-auto text-brand-soft" aria-hidden="true" />
              <p className="mt-3 font-heading text-lg font-bold text-fg">Aún no tienes amigos en Roll2Go</p>
              <p className="mx-auto mt-1 max-w-[46ch] text-sm text-muted">
                Busca a tu grupo por su nombre de usuario y envíales una solicitud: así veréis vuestros personajes y podréis escribiros.
              </p>
            </div>
          )}
        </div>

        <aside className="space-y-6">
          <section aria-labelledby="me-lfg-title" className="rounded-xl border border-line bg-panel p-5">
            <h2 id="me-lfg-title" className="mb-3 flex items-center gap-2 font-heading text-base font-bold text-fg">
              <Swords size={16} className="text-brand-soft" aria-hidden="true" /> Tu estado
            </h2>
            <LfgToggle initial={lookingForGroup} />
            <details className="group mt-3 text-sm text-muted">
              <summary className="cursor-pointer list-none font-semibold text-muted transition-colors hover:text-fg [&::-webkit-details-marker]:hidden">
                ¿Quién lo ve?
              </summary>
              <p className="mt-2">
                Tus amigos, en esta página, y quien visite tu perfil. No apareces en ninguna lista de desconocidos y el buscador
                no lo muestra a quien no es tu amigo.
              </p>
            </details>
          </section>

          {friends.length > 0 && (
            <section aria-labelledby="lfg-title" className="rounded-xl border border-line bg-panel p-5">
              <h2 id="lfg-title" className="font-heading text-base font-bold text-fg">Amigos buscando grupo</h2>
              {lfg.length > 0 ? (
                <>
                  <p className="mt-2 text-sm text-muted">
                    {lfg.length === 1 ? "Este amigo busca partida." : "Estos amigos buscan partida."} Invítalos a una campaña.
                  </p>
                  <ul className="mt-3 space-y-1">
                    {lfg.map((f) => (
                      <li key={f.username}>
                        <Link href={`/users/${f.username}`} className="flex items-center gap-3 rounded-md px-2 py-1.5 transition-colors hover:bg-surface">
                          <Avatar url={f.avatarUrl} size={36} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold text-fg">{f.displayName}</span>
                            <span className="block truncate text-xs text-muted">@{f.username}</span>
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href="/campaigns" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
                    <UserPlus size={15} aria-hidden="true" /> Ir a mis campañas
                  </Link>
                </>
              ) : (
                <p className="mt-2 text-sm text-muted">Ningún amigo busca grupo ahora mismo.</p>
              )}
            </section>
          )}

          {friends.length === 0 && (
            <section aria-labelledby="find-title" className="rounded-xl border border-line bg-panel p-5">
              <h2 id="find-title" className="flex items-center gap-2 font-heading text-base font-bold text-fg">
                <Search size={16} className="text-brand-soft" aria-hidden="true" /> Cómo encontrar a tu grupo
              </h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted">
                <li>Pídeles su nombre de usuario y búscalo arriba (o su nombre visible).</li>
                <li>Comparte tu usuario, <strong className="text-fg">@{me.username}</strong>, para que te encuentren.</li>
                <li>Al aceptar la solicitud podréis escribiros y ver vuestros personajes según vuestra privacidad.</li>
              </ul>
            </section>
          )}

          {blockedUsers.length > 0 && (
            <details className="group rounded-xl border border-line bg-panel">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-5 py-4 font-heading text-base font-bold text-fg [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <Ban size={16} className="text-muted" aria-hidden="true" /> Bloqueados
                  <span className="rounded-full bg-surface px-2 py-px text-xs font-bold text-muted">{blockedUsers.length}</span>
                </span>
                <ChevronDown size={18} className="text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <ul className="divide-y divide-line border-t border-line">
                {blockedUsers.map((u) => (
                  <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold text-fg">{u.displayName}</span>
                      <span className="block truncate text-xs text-muted">@{u.username}</span>
                    </span>
                    <ConfirmAction
                      url={`/api/blocks/${u.username}`}
                      method="DELETE"
                      label="Desbloquear"
                      question={`¿Quieres desbloquear a ${u.displayName}?`}
                      confirmLabel="Sí, desbloquear"
                    />
                  </li>
                ))}
              </ul>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}
