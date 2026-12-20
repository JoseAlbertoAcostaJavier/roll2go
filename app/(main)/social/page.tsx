import type { Metadata } from "next";
import Link from "next/link";
import { Ban, ChevronDown, Eye, Inbox, Send, Swords, UserPlus, Users } from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import FriendActions from "@/app/components/social/FriendActions";
import PersonMenu from "@/app/components/social/PersonMenu";
import UserSearch from "@/app/components/social/UserSearch";
import LfgToggle from "@/app/components/social/LfgToggle";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";
import type { Relation } from "@/lib/shared/users";
import { socialOverview, type SocialPerson } from "@/lib/server/social/queries";
import { first } from "@/lib/utils/utils";

export const metadata: Metadata = { title: "Social" };

/* Social: el espacio de las personas. Tres apartados, cada uno con una tarea:
   - Mi círculo: mantener las relaciones (amigos, mensajes, quién de ellos busca grupo) y tu propia disponibilidad.
   - Explorar jugadores: encontrar a alguien concreto por su usuario o nombre visible.
   - Solicitudes: responder a las recibidas y revisar las enviadas.
   Son enlaces (?tab=…), no pestañas ARIA: cada apartado es una vista con su propia URL (DESIGN.md 7.3).
   Privacidad: «Busco grupo» solo se indica de tus amigos (lo filtra el servidor); no hay listas públicas de desconocidos
   y el buscador nunca lista a nadie sin texto. Buscar campañas que reclutan será cosa de Explorar, no de Social. */
const TABS = [
  { id: "circulo", label: "Mi círculo", icon: Users },
  { id: "explorar", label: "Explorar jugadores", icon: UserPlus },
  { id: "solicitudes", label: "Solicitudes", icon: Inbox },
] as const;
type Tab = (typeof TABS)[number]["id"];

export default async function SocialPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser("/social");
  const sp = await searchParams;
  const { people, blockedUsers, lookingForGroup, favoriteSystems } = await socialOverview(me.id);
  const pick = (rel: Relation) => people.filter((p) => p.relation === rel);
  const friends = pick("friend");
  const incoming = pick("incoming");
  const outgoing = pick("outgoing");

  // Sin pestaña elegida: si hay solicitudes por responder, se abre en ellas; si no tienes amigos, en el buscador
  const asked = TABS.find((t) => t.id === first(sp.tab))?.id;
  const tab: Tab = asked ?? (incoming.length > 0 ? "solicitudes" : friends.length === 0 ? "explorar" : "circulo");
  const count: Record<Tab, number | null> = { circulo: friends.length, explorar: null, solicitudes: incoming.length };

  return (
    <>
      <PageShell>
        <PageHeader
          title="Social"
          description="Tu círculo de juego: encuentra jugadores, gestiona tus amistades y escribe a tu grupo."
        />
      <nav aria-label="Apartados de Social" className="overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex min-w-max gap-1">
          {TABS.map(({ id, label, icon: Icon }) => {
            const current = id === tab;
            const n = count[id];
            const urgent = id === "solicitudes" && incoming.length > 0;
            return (
              <Link
                key={id}
                href={`/social?tab=${id}`}
                scroll={false}
                aria-current={current ? "page" : undefined}
                className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-[3px] px-4 py-3 font-heading text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-soft ${
                  current ? "border-brand text-fg" : "border-transparent text-muted hover:border-line-strong hover:text-fg"
                }`}
              >
                <Icon size={16} aria-hidden="true" />
                {label}
                {n !== null && n > 0 && (
                  <span className={`min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums ${urgent ? "bg-brand text-white" : "bg-surface text-muted"}`}>
                    {n}
                    {urgent && <span className="sr-only"> por responder</span>}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="pt-6">
        {tab === "circulo" && (
          <Circle friends={friends} blocked={blockedUsers} lookingForGroup={lookingForGroup} username={me.username} openBlocked={first(sp.bloqueados) === "1"} />
        )}
        {tab === "explorar" && <UserSearch initialQuery={first(sp.q) ?? ""} mySystems={favoriteSystems} />}
        {tab === "solicitudes" && <Requests incoming={incoming} outgoing={outgoing} />}
      </div>
      </PageShell>
    </>
  );
}

// -----------------------------------------------------------------------------
// Mi círculo
// -----------------------------------------------------------------------------

function Circle({ friends, blocked, lookingForGroup, username, openBlocked }: {
  friends: SocialPerson[];
  blocked: { id: string; username: string; displayName: string }[];
  lookingForGroup: boolean;
  username: string;
  /** Llega desde Ajustes › Privacidad («Gestionar bloqueados»): la lista se abre. */
  openBlocked: boolean;
}) {
  const lfg = friends.filter((f) => f.lookingForGroup);
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-8">
        {/* Amigos que buscan grupo: solo si los hay (un panel vacío no aporta nada) */}
        {lfg.length > 0 && (
          <section aria-labelledby="lfg-title" className="rounded-xl border border-brand/50 bg-brand/5 p-4 sm:p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="lfg-title" className="flex items-center gap-2 font-heading text-lg font-bold text-fg">
                <Swords size={18} className="text-brand-soft" aria-hidden="true" />
                {lfg.length === 1 ? "1 amigo busca grupo" : `${lfg.length} amigos buscan grupo`}
              </h2>
              <Link href="/campaigns" className="text-sm font-semibold text-brand-soft hover:underline">
                Invitarlos a una campaña
              </Link>
            </div>
            <ul className="mt-3 flex flex-wrap gap-2">
              {lfg.map((f) => (
                <li key={f.username}>
                  <Link href={`/users/${f.username}`} className="flex min-h-11 items-center gap-2 rounded-full border border-line-strong bg-panel py-1 pl-1 pr-4 text-sm font-semibold text-fg transition-colors hover:border-fg">
                    <Avatar url={f.avatarUrl} size={32} />
                    {f.displayName}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="friends-title">
          <h2 id="friends-title" className="mb-3 flex items-baseline gap-2 font-heading text-lg font-bold text-fg">
            Mis amigos <span className="text-sm font-semibold tabular-nums text-muted">{friends.length}</span>
          </h2>
          {friends.length === 0 ? (
            <div className="rounded-xl border border-dashed border-line p-8 text-center sm:p-12">
              <Users size={28} className="mx-auto text-brand-soft" aria-hidden="true" />
              <p className="mt-3 font-heading text-lg font-bold text-fg">Aún no tienes amigos en Roll2Go</p>
              <p className="mx-auto mt-1 max-w-[50ch] text-sm text-muted">
                Busca a tu grupo por su nombre de usuario o comparte el tuyo, <strong className="text-fg">@{username}</strong>, para que te encuentren.
              </p>
              <Link href="/social?tab=explorar" className={`${secondaryButtonSm} mx-auto mt-5 w-fit`}>
                <UserPlus size={15} aria-hidden="true" /> Explorar jugadores
              </Link>
            </div>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {friends.map((f) => <FriendCard key={f.username} p={f} />)}
            </ul>
          )}
        </section>
      </div>

      <aside className="space-y-6">
        <section aria-labelledby="me-lfg-title" className="rounded-xl border border-line bg-panel p-5">
          <h2 id="me-lfg-title" className="font-heading text-base font-bold text-fg">Disponibilidad para jugar</h2>
          <p className="mb-4 mt-1 text-sm text-muted">Haz saber que buscas una campaña en la que jugar.</p>
          <LfgToggle initial={lookingForGroup} />
          <div className="mt-4 rounded-lg bg-surface-inset p-3 text-sm text-muted">
            <p className="flex items-center gap-1.5 font-semibold text-fg">
              <Eye size={14} aria-hidden="true" /> Dónde se ve
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-5">
              <li>En tu perfil, para quien pueda visitarlo.</li>
              <li>En Social, solo para tus amigos.</li>
              <li>Nunca en listas de desconocidos ni en el buscador.</li>
            </ul>
          </div>
          <p className="mt-3 text-xs text-muted">
            «Busco grupo» habla de ti como jugador. Que una campaña busque jugadores será una opción de la propia campaña.
          </p>
        </section>

        {/* Siempre presente (aunque esté vacía): Ajustes › Privacidad enlaza aquí */}
          <details id="bloqueados" open={openBlocked || undefined} className="group scroll-mt-24 rounded-xl border border-line bg-panel">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-5 py-4 font-heading text-base font-bold text-fg [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <Ban size={16} className="text-muted" aria-hidden="true" /> Bloqueados
                <span className="rounded-full bg-surface px-2 py-px text-xs font-bold text-muted">{blocked.length}</span>
              </span>
              <ChevronDown size={18} className="text-muted transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
            </summary>
            <p className="border-t border-line px-5 pt-3 text-xs text-muted">No te ven en el buscador ni pueden escribirte. Tú tampoco a ellos.</p>
            {blocked.length === 0 && (
              <p className="px-5 pb-4 pt-2 text-sm text-muted">No has bloqueado a nadie. Puedes hacerlo desde el menú «⋯» de cualquier persona.</p>
            )}
            <ul className="divide-y divide-line">
              {blocked.map((u) => (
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
      </aside>
    </div>
  );
}

/* Tarjeta de amigo: avatar grande, nombre y usuario (toda la tarjeta lleva a su perfil), si busca grupo y las acciones
   de la vista: mensaje y, en «⋯», eliminar o bloquear. */
function FriendCard({ p }: { p: SocialPerson }) {
  return (
    <li className="relative flex items-center gap-3 rounded-xl border border-line bg-panel p-3.5 transition-colors hover:border-line-strong has-[a:focus-visible]:border-line-strong">
      <span className={`shrink-0 rounded-full p-0.5 ${p.lookingForGroup ? "bg-brand" : "bg-transparent"}`}>
        <Avatar url={p.avatarUrl} size={52} />
      </span>
      <div className="min-w-0 flex-1">
        <Link
          href={`/users/${p.username}`}
          className="block truncate font-heading font-bold text-fg outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:underline"
        >
          {p.displayName}
        </Link>
        <p className="truncate text-sm text-muted">@{p.username}</p>
        {p.lookingForGroup && (
          <p className="mt-0.5 inline-flex items-center gap-1 text-xs font-semibold text-brand-soft">
            <Swords size={12} aria-hidden="true" /> Busca grupo
          </p>
        )}
      </div>
      <div className="relative z-10 flex shrink-0 items-center">
        <Link href={`/messages/${p.username}`} aria-label={`Escribir a ${p.displayName}`} className="inline-flex size-11 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface hover:text-fg">
          <Send size={17} aria-hidden="true" />
        </Link>
        <PersonMenu username={p.username} displayName={p.displayName} isFriend />
      </div>
    </li>
  );
}

// -----------------------------------------------------------------------------
// Solicitudes
// -----------------------------------------------------------------------------

function Requests({ incoming, outgoing }: { incoming: SocialPerson[]; outgoing: SocialPerson[] }) {
  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <RequestList
        id="incoming-title"
        title="Recibidas"
        people={incoming}
        hint="Al aceptar podréis escribiros y ver vuestros personajes, según la privacidad de cada uno."
        empty="No tienes solicitudes por responder."
        accent
      />
      <RequestList
        id="outgoing-title"
        title="Enviadas"
        people={outgoing}
        hint="Esperando respuesta. Puedes cancelarlas cuando quieras."
        empty="No tienes solicitudes enviadas pendientes."
      />
    </div>
  );
}

function RequestList({ id, title, people, hint, empty, accent = false }: {
  id: string; title: string; people: SocialPerson[]; hint: string; empty: string; accent?: boolean;
}) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="flex items-baseline gap-2 font-heading text-lg font-bold text-fg">
        {title}
        <span className={`rounded-full px-2 py-px text-xs font-bold tabular-nums ${accent && people.length > 0 ? "bg-brand text-white" : "bg-surface text-muted"}`}>
          {people.length}
        </span>
      </h2>
      <p className="mb-3 mt-1 text-sm text-muted">{hint}</p>
      {people.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul className={`divide-y divide-line overflow-hidden rounded-xl border bg-panel ${accent ? "border-brand/50" : "border-line"}`}>
          {people.map((p) => (
            <li key={p.username} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <Avatar url={p.avatarUrl} size={44} />
              <div className="min-w-0 flex-1">
                <Link href={`/users/${p.username}`} className="block truncate font-heading font-bold text-fg hover:underline">
                  {p.displayName}
                </Link>
                <p className="truncate text-sm text-muted">@{p.username}</p>
              </div>
              <FriendActions username={p.username} initialRelation={p.relation} hideRemove align="start" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
