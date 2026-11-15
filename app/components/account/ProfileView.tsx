import Link from "next/link";
import {
  CalendarDays, Dices, Eye, Lock, MapPin, Pencil, ShieldCheck, Sparkles, UserRound, Users, Swords, type LucideIcon,
} from "lucide-react";
import Avatar from "@/app/components/ui/Avatar";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import MaskIcon from "@/app/components/ui/MaskIcon";
import FriendActions from "@/app/components/social/FriendActions";
import { StatusIcon } from "@/app/components/characters/sheet/StatusBadge";
import { classGlyphSrc } from "@/lib/utils/icons";
import { initialsOf } from "@/lib/utils/initials";
import { VISIBILITIES, experienceText, type Visibility } from "@/lib/shared/profile";
import type { ProfileCharacter, ProfilePage, UserCard } from "@/lib/shared/users";

export type ProfileTab = "resumen" | "personajes" | "amigos";
export const PROFILE_TABS: ProfileTab[] = ["resumen", "personajes", "amigos"];

const STATUS_LABEL = { active: "", retired: "Retirado", dead: "Fallecido", npc: "PNJ" } as const;
const visibilityLabel = (v: Visibility) => VISIBILITIES.find((x) => x.id === v)?.label ?? "";
const monthYear = (iso: string) => new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric" }).format(new Date(iso));

/* Perfil de un jugador: cabecera (identidad, preferencias, contadores que llevan a su pestaña y acciones), pestañas
   Resumen / Personajes / Amigos y su contenido. El propio y el ajeno comparten diseño; cambian las acciones (editar y
   privacidad, o amistad, mensaje y bloqueo) y lo que se ve según la privacidad del dueño. */
export default function ProfileView({ profile: p, tab, base }: { profile: ProfilePage; tab: ProfileTab; base: string }) {
  const self = p.viewer === "self";
  const href = (t: ProfileTab) => (t === "resumen" ? base : `${base}?tab=${t}`);
  const name = p.displayName;

  return (
    <div className="mx-auto max-w-275 px-5 py-10">
      <section aria-labelledby="profile-name" className="animate-fade-up rounded-xl border border-line bg-panel p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-start">
          {/* Avatar: en el propio, al pasar el ratón se ofrece cambiarlo */}
          <div className="shrink-0 self-center md:self-start">
            {self ? (
              <Link href="/settings/profile" className="group relative block rounded-full" aria-label="Cambiar foto de perfil">
                <span className="block rounded-full border-4 border-line-strong transition-colors group-hover:border-brand-soft">
                  <Avatar url={p.avatarUrl} size={120} />
                </span>
                <span aria-hidden="true" className="absolute inset-1 flex items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  <Pencil size={22} />
                </span>
              </Link>
            ) : (
              <span className="block rounded-full border-4 border-line-strong">
                <Avatar url={p.avatarUrl} size={120} />
              </span>
            )}
          </div>

          <div className="min-w-0 flex-1 text-center md:text-left">
            <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 md:justify-start">
              <h1 id="profile-name" className="font-heading text-3xl font-extrabold text-fg wrap-anywhere">{name}</h1>
              {p.lookingForGroup && (
                <span className="flex items-center gap-1.5 rounded-full border border-brand-soft/50 bg-brand-soft/10 px-2.5 py-0.5 text-xs font-bold text-fg">
                  <Swords size={13} className="text-brand-soft" aria-hidden="true" /> Buscando grupo
                </span>
              )}
            </div>
            <p className="text-sm text-muted">@{p.username}</p>
            <ul className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm text-muted md:justify-start">
              {p.pronouns && <Meta icon={UserRound} label="Pronombres">{p.pronouns}</Meta>}
              {p.location && <Meta icon={MapPin} label="Ubicación">{p.location}</Meta>}
              <Meta icon={CalendarDays} label="Miembro">Miembro desde {monthYear(p.memberSince)}</Meta>
            </ul>
            {p.bio && <p className="mx-auto mt-4 max-w-prose whitespace-pre-wrap break-words text-fg md:mx-0">{p.bio}</p>}

            {/* Contadores: llevan a su pestaña; si son privados, se dice */}
            <div className="mt-5 grid grid-cols-2 gap-3 sm:max-w-sm">
              <Stat href={href("personajes")} value={p.characterCount} label={p.characterCount === 1 ? "Personaje" : "Personajes"} />
              <Stat href={href("amigos")} value={p.friendCount} label={p.friendCount === 1 ? "Amigo" : "Amigos"} />
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-3 md:items-end">
            {self ? (
              <>
                <Link href="/settings/profile" className="flex items-center gap-2 rounded-md bg-brand px-4 py-2.5 font-heading text-sm font-bold text-white transition-colors hover:bg-brand-hover">
                  <Pencil size={15} aria-hidden="true" /> Editar perfil
                </Link>
                <Link href="/settings/profile#privacidad" className="flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-fg">
                  <ShieldCheck size={15} aria-hidden="true" /> Privacidad
                </Link>
              </>
            ) : p.blockedByMe ? (
              <div className="flex flex-col items-center gap-2 md:items-end">
                <p className="text-sm text-muted">Has bloqueado a {p.username}.</p>
                <ConfirmAction url={`/api/blocks/${p.username}`} method="DELETE" label="Desbloquear" question="¿Desbloquear a este usuario?" confirmLabel="Sí, desbloquear" />
              </div>
            ) : p.blockedByThem ? null : (
              <>
                <FriendActions username={p.username} initialRelation={p.relation} showStatus align="start" />
                <ConfirmAction
                  url={`/api/blocks/${p.username}`}
                  method="PUT"
                  label="Bloquear usuario"
                  question={`¿Quieres bloquear a ${p.username}? Dejará de poder escribirte y enviarte solicitudes.`}
                  confirmLabel="Sí, bloquear"
                />
              </>
            )}
          </div>
        </div>
      </section>

      <nav aria-label="Secciones del perfil" className="mt-8 flex gap-1 overflow-x-auto border-b border-line">
        {PROFILE_TABS.map((t) => {
          const count = t === "personajes" ? p.characterCount : t === "amigos" ? p.friendCount : null;
          return (
            <Link
              key={t}
              href={href(t)}
              scroll={false}
              aria-current={t === tab ? "page" : undefined}
              className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
                t === tab ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg"
              }`}
            >
              {t === "resumen" ? "Resumen" : t === "personajes" ? "Personajes" : "Amigos"}
              {count !== null && <span className="ml-1.5 text-xs text-muted">({count})</span>}
            </Link>
          );
        })}
      </nav>

      <div className="pt-6">
        {tab === "resumen" && <Summary p={p} href={href} />}
        {tab === "personajes" && (
          <Section title="Personajes" visibility={p.privacy?.characters}>
            {p.characters === null ? <Hidden name={name} what="sus personajes" /> : p.characters.length === 0 ? (
              <Empty text={self ? "Aún no has creado ningún personaje." : `${name} aún no tiene personajes.`} action={self ? { href: "/characters", label: "Ir a Mis personajes" } : undefined} />
            ) : <CharacterGrid list={p.characters} linked={self} />}
          </Section>
        )}
        {tab === "amigos" && (
          <Section title="Amigos" visibility={p.privacy?.friends}>
            {p.friends === null ? <Hidden name={name} what="sus amigos" /> : p.friends.length === 0 ? (
              <Empty text={self ? "Aún no tienes amigos en Roll2Go." : `${name} aún no tiene amigos en Roll2Go.`} action={self ? { href: "/social", label: "Buscar jugadores" } : undefined} />
            ) : <FriendGrid list={p.friends} />}
          </Section>
        )}
      </div>
    </div>
  );
}

function Meta({ icon: Icon, label, children }: { icon: LucideIcon; label: string; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-1.5">
      <Icon size={14} aria-hidden="true" />
      <span className="sr-only">{label}: </span>
      {children}
    </li>
  );
}

function Stat({ href, value, label }: { href: string; value: number | null; label: string }) {
  return (
    <Link href={href} scroll={false} className="group rounded-lg border border-line bg-surface px-4 py-3 text-left transition-colors hover:border-brand-soft">
      <span className="flex items-center gap-1.5 font-heading text-2xl font-extrabold text-fg">
        {value ?? <Lock size={18} className="text-muted" aria-label="Privado" />}
      </span>
      <span className="text-sm text-muted group-hover:text-fg">{label}{value === null && <span className="sr-only"> (privado)</span>}</span>
    </Link>
  );
}

// Título de pestaña; al dueño se le recuerda quién la ve
function Section({ title, visibility, children }: { title: string; visibility?: Visibility; children: React.ReactNode }) {
  return (
    <section aria-label={title}>
      {visibility && (
        <p className="mb-4 flex items-center gap-1.5 text-xs text-muted">
          <Eye size={13} aria-hidden="true" /> Visible para: <strong className="font-semibold text-fg">{visibilityLabel(visibility)}</strong> ·{" "}
          <Link href="/settings/profile#privacidad" className="font-semibold text-brand-soft hover:underline">Cambiar</Link>
        </p>
      )}
      {children}
    </section>
  );
}

function Hidden({ name, what }: { name: string; what: string }) {
  return (
    <p className="flex items-center gap-2 rounded-xl border border-dashed border-line p-8 text-sm text-muted">
      <Lock size={16} aria-hidden="true" /> {name} no comparte {what}.
    </p>
  );
}

function Empty({ text, action }: { text: string; action?: { href: string; label: string } }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
      <p>{text}</p>
      {action && <Link href={action.href} className="mt-2 inline-block font-semibold text-brand-soft hover:underline">{action.label}</Link>}
    </div>
  );
}

// Resumen: sobre el jugador (si hay algo que contar) y sus personajes destacados
function Summary({ p, href }: { p: ProfilePage; href: (t: ProfileTab) => string }) {
  const self = p.viewer === "self";
  const about = p.favoriteSystems.length > 0 || p.playingSince !== null || p.lookingForGroup;
  const featured = p.characters?.filter((c) => c.status !== "npc").slice(0, 3) ?? null;
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <section aria-labelledby="featured-title">
        <div className="mb-4 flex items-baseline justify-between gap-3">
          <h2 id="featured-title" className="font-heading text-lg font-bold text-fg">Personajes destacados</h2>
          {featured && featured.length > 0 && (
            <Link href={href("personajes")} scroll={false} className="text-sm font-semibold text-brand-soft hover:underline">Ver todos</Link>
          )}
        </div>
        {featured === null ? <Hidden name={p.displayName} what="sus personajes" /> : featured.length === 0 ? (
          <Empty text={self ? "Tus personajes aparecerán aquí." : `${p.displayName} aún no tiene personajes.`} action={self ? { href: "/characters", label: "Crear un personaje" } : undefined} />
        ) : <CharacterGrid list={featured} linked={self} />}
      </section>

      <aside aria-labelledby="about-title" className="space-y-5">
        <h2 id="about-title" className="font-heading text-lg font-bold text-fg">Sobre {self ? "ti" : "el jugador"}</h2>
        {about ? (
          <dl className="space-y-4 text-sm">
            {p.lookingForGroup && (
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Swords size={13} aria-hidden="true" /> Buscando grupo</dt>
                <dd className="mt-0.5 text-fg">{self ? "Le dices a otros jugadores que buscas partida." : "Le interesa unirse a campañas y conocer jugadores."}</dd>
              </div>
            )}
            {p.favoriteSystems.length > 0 && (
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Sparkles size={13} aria-hidden="true" /> Juegos favoritos</dt>
                <dd className="mt-1.5 flex flex-wrap gap-1.5">
                  {p.favoriteSystems.map((s) => (
                    <Link key={s.id} href={`/systems/${s.id}`} className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-semibold text-fg hover:border-brand-soft">{s.name}</Link>
                  ))}
                </dd>
              </div>
            )}
            {p.playingSince !== null && (
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-semibold text-muted"><Dices size={13} aria-hidden="true" /> Experiencia</dt>
                <dd className="mt-0.5 text-fg">{experienceText(p.playingSince)}</dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-sm text-muted">
            {self ? <>Cuenta a otros jugadores a qué te gusta jugar y si buscas grupo. <Link href="/settings/profile" className="font-semibold text-brand-soft hover:underline">Completar perfil</Link></> : "Aún no ha contado nada sobre sí."}
          </p>
        )}
        {p.friends && p.friends.length > 0 && (
          <div>
            <h3 className="mb-2 flex items-center justify-between text-sm font-semibold text-fg">
              <span className="flex items-center gap-1.5"><Users size={14} aria-hidden="true" /> Amigos</span>
              <Link href={href("amigos")} scroll={false} className="text-xs font-semibold text-brand-soft hover:underline">Ver todos</Link>
            </h3>
            <ul className="flex flex-wrap gap-2">
              {p.friends.slice(0, 8).map((f) => (
                <li key={f.id}>
                  <Link href={`/users/${f.username}`} title={f.displayName} className="block rounded-full ring-2 ring-transparent transition hover:ring-brand-soft">
                    <Avatar url={f.avatarUrl} size={36} />
                    <span className="sr-only">{f.displayName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}

// Galería: misma forma que las tarjetas de «Mis personajes»; solo el dueño abre la ficha desde aquí
function CharacterGrid({ list, linked }: { list: ProfileCharacter[]; linked: boolean }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-4">
      {list.map((c) => {
        const body = (
          <>
            <span aria-hidden="true" className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-linear-to-br from-line/60 to-surface text-lg font-bold text-muted">
              {c.portraitUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.portraitUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
              ) : c.classes[0]?.icon ? <MaskIcon src={classGlyphSrc(c.classes[0].icon)} size={36} className="opacity-60" /> : initialsOf(c.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-heading font-extrabold text-fg">{c.name}</span>
              {c.species && <span className="block truncate text-sm text-muted">{c.species}</span>}
              {c.classes.length > 0 && (
                <span className="block truncate text-sm font-semibold text-fg">
                  {c.classes.map((k) => `${k.name}${k.level ? ` ${k.level}` : ""}`).join(" / ")}
                </span>
              )}
              <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                {c.systemName}
                {c.status !== "active" && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-line-strong px-1.5 py-px">
                    <StatusIcon status={c.status} size={11} /> {STATUS_LABEL[c.status]}
                  </span>
                )}
              </span>
            </span>
          </>
        );
        const box = "flex gap-3 rounded-xl border border-line bg-panel p-3.5";
        return (
          <li key={c.id}>
            {linked ? <Link href={`/characters/${c.id}`} className={`${box} transition-colors hover:border-brand-soft`}>{body}</Link> : <div className={box}>{body}</div>}
          </li>
        );
      })}
    </ul>
  );
}

function FriendGrid({ list }: { list: UserCard[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-3">
      {list.map((f) => (
        <li key={f.id}>
          <Link href={`/users/${f.username}`} className="flex items-center gap-3 rounded-xl border border-line bg-panel p-3 transition-colors hover:border-brand-soft">
            <Avatar url={f.avatarUrl} size={44} />
            <span className="min-w-0">
              <span className="block truncate font-semibold text-fg">{f.displayName}</span>
              <span className="block truncate text-xs text-muted">@{f.username}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
