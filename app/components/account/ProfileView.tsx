
import Link from "next/link";
import {
  CalendarDays,
  Dices,
  Eye,
  Lock,
  MapPin,
  Pencil,
  Sparkles,
  UserRound,
  Swords,
  ChevronRight,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";

import Avatar from "@/app/components/ui/Avatar";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import MaskIcon from "@/app/components/ui/MaskIcon";
import FriendActions from "@/app/components/social/FriendActions";
import PersonMenu from "@/app/components/social/PersonMenu";
import { StatusIcon } from "@/app/components/characters/sheet/StatusBadge";

import { classGlyphSrc } from "@/lib/utils/icons";
import { initialsOf } from "@/lib/utils/initials";
import {
  VISIBILITIES,
  experienceText,
  type Visibility,
} from "@/lib/shared/profile";
import type {
  ProfileCharacter,
  ProfilePage,
  UserCard,
} from "@/lib/shared/users";

// -----------------------------------------------------------------------------
// Types y constantes
// -----------------------------------------------------------------------------

export type ProfileTab = "resumen" | "personajes" | "amigos";

export const PROFILE_TABS: ProfileTab[] = [
  "resumen",
  "personajes",
  "amigos",
];

const STATUS_LABEL = {
  active: "",
  retired: "Retirado",
  dead: "Fallecido",
  npc: "PNJ",
} as const;

const visibilityLabel = (visibility: Visibility) =>
  VISIBILITIES.find((item) => item.id === visibility)?.label ?? "";

const monthYear = (iso: string) =>
  new Intl.DateTimeFormat("es-ES", {
    month: "long",
    year: "numeric",
  }).format(new Date(iso));

const tabLabel = (tab: ProfileTab) => {
  switch (tab) {
    case "resumen":
      return "Resumen";
    case "personajes":
      return "Personajes";
    case "amigos":
      return "Amigos";
  }
};

// -----------------------------------------------------------------------------
// Vista principal
// -----------------------------------------------------------------------------

export default function ProfileView({
  profile: p,
  tab,
  base,
}: {
  profile: ProfilePage;
  tab: ProfileTab;
  base: string;
}) {
  const self = p.viewer === "self";
  const name = p.displayName;

  const href = (target: ProfileTab) =>
    target === "resumen" ? base : `${base}?tab=${target}`;

  const hasPlayerInfo =
    p.lookingForGroup ||
    p.favoriteSystems.length > 0 ||
    p.playingSince !== null;

  return (
    <main className="mx-auto w-full max-w-275 px-4 py-6 sm:px-5 sm:py-10">
      {/* ------------------------------------------------------------------ */}
      {/* Cabecera del perfil                                                */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="profile-name"
        className="relative isolate overflow-hidden rounded-2xl border border-line bg-panel shadow-sm animate-fade-up"
      >
      {/* Portada decorativa: conserva el fundido original */}
      {p.bannerUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 z-0 w-3/5 sm:w-1/2"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={p.bannerUrl}
            alt=""
            className="
              h-full w-full object-cover object-[center_20%]
              opacity-60
              [mask-composite:intersect]
              [mask-image:linear-gradient(to_right,transparent,black_55%),linear-gradient(to_top,transparent,black_45%)]
            "
          />
        </div>
      )}

        <div className="relative z-10 p-5 sm:p-7 lg:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-7">
            {/* Avatar */}
            <div className="shrink-0">
              {self ? (
                <Link
                  href="/settings/profile"
                  className="group relative block rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-4 focus-visible:ring-offset-panel"
                  aria-label="Cambiar foto de perfil"
                >
                  <AvatarRing
                    lfg={p.lookingForGroup}
                    url={p.avatarUrl}
                  />

                  <span
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100"
                  >
                    <Pencil size={22} />
                  </span>
                </Link>
              ) : (
                <AvatarRing
                  lfg={p.lookingForGroup}
                  url={p.avatarUrl}
                />
              )}
            </div>

            {/* Identidad */}
            <div className="min-w-0 flex-1 self-center">
              <h1
                id="profile-name"
                className="wrap-anywhere font-heading text-3xl font-extrabold leading-tight text-fg sm:text-4xl"
              >
                {name}
              </h1>

              <p className="mt-1 text-sm font-medium text-muted">
                @{p.username}
              </p>

              <span
                aria-hidden="true"
                className="mt-3 block h-0.5 w-12 rounded-full bg-brand"
              />

              {/* Metadatos */}
              <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                {p.pronouns && (
                  <Meta icon={UserRound} label="Pronombres">
                    {p.pronouns}
                  </Meta>
                )}

                {p.location && (
                  <Meta icon={MapPin} label="Ubicación">
                    {p.location}
                  </Meta>
                )}

                <Meta icon={CalendarDays} label="Miembro">
                  Miembro desde {monthYear(p.memberSince)}
                </Meta>
              </ul>
            </div>

            {/* Acciones */}
            <div className="flex shrink-0 items-center gap-2 sm:justify-end">
              {self ? (
                <Link
                  href="/settings/profile"
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-4 py-2.5 font-heading text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-panel"
                >
                  <Pencil size={15} aria-hidden="true" />
                  Editar perfil
                </Link>
              ) : p.blockedByMe ? (
                <div className="flex flex-wrap items-center gap-3">
                  <p className="text-sm text-muted">
                    Has bloqueado a {p.username}.
                  </p>

                  <ConfirmAction
                    url={`/api/blocks/${p.username}`}
                    method="DELETE"
                    label="Desbloquear"
                    question="¿Desbloquear a este usuario?"
                    confirmLabel="Sí, desbloquear"
                  />
                </div>
              ) : p.blockedByThem ? null : (
                <div className="flex items-center gap-1.5 rounded-lg border border-line bg-panel/80 p-1.5 backdrop-blur-sm">
                  <FriendActions
                    username={p.username}
                    initialRelation={p.relation}
                    showStatus
                    align="start"
                    hideRemove
                  />

                  <PersonMenu
                    username={p.username}
                    displayName={name}
                    isFriend={p.relation === "friend"}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Biografía */}
          {p.bio && (
            <div className="mt-6 max-w-3xl border-t border-line/80 pt-5">
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-fg sm:text-base">
                {p.bio}
              </p>
            </div>
          )}

          {/* Información del jugador */}
          {hasPlayerInfo ? (
            <PlayerInfo profile={p} />
          ) : self ? (
            <div className="mt-6 flex flex-col gap-2 border-t border-line/80 pt-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted">
                Cuenta a otros jugadores a qué te gusta jugar y si buscas grupo.
              </p>

              <Link
                href="/settings/profile"
                className="inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-brand-soft transition-colors hover:text-fg"
              >
                Completar perfil
                <ChevronRight size={15} aria-hidden="true" />
              </Link>
            </div>
          ) : null}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Navegación del perfil                                              */}
      {/* ------------------------------------------------------------------ */}

      <nav
        aria-label="Secciones del perfil"
        className="mt-7 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <div className="flex min-w-max gap-1">
          {PROFILE_TABS.map((item) => {
            const current = item === tab;

            const count =
              item === "personajes"
                ? p.characterCount
                : item === "amigos"
                  ? p.friendCount
                  : null;

            return (
              <Link
                key={item}
                href={href(item)}
                scroll={false}
                aria-current={current ? "page" : undefined}
                className={[
                  "-mb-px inline-flex items-center gap-2 border-b-[3px] px-4 py-3 font-heading text-sm font-bold transition-colors",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand",
                  current
                    ? "border-brand text-fg"
                    : "border-transparent text-muted hover:border-line-strong hover:text-fg",
                ].join(" ")}
              >
                {tabLabel(item)}

                {count !== null && (
                  <span
                    className={[
                      "min-w-5 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums",
                      current
                        ? "bg-brand/15 text-brand-soft"
                        : "bg-surface text-muted",
                    ].join(" ")}
                  >
                    {count}
                  </span>
                )}

                {count === null && item !== "resumen" && (
                  <>
                    <Lock
                      size={12}
                      className="text-muted"
                      aria-hidden="true"
                    />
                    <span className="sr-only">
                      La visibilidad depende de la privacidad del perfil.
                    </span>
                  </>
                )}
              </Link>
            );
          })}
        </div>
      </nav>

      {/* ------------------------------------------------------------------ */}
      {/* Contenido de la pestaña                                            */}
      {/* ------------------------------------------------------------------ */}

      <div className="pt-6">
        {tab === "resumen" && (
          <Summary
            profile={p}
            href={href}
          />
        )}

        {tab === "personajes" && (
          <Section
            title="Personajes"
            visibility={p.privacy?.characters}
            isOwner={self}
          >
            {p.characters === null ? (
              <Hidden name={name} what="sus personajes" />
            ) : p.characters.length === 0 ? (
              <Empty
                text={
                  self
                    ? "Aún no has creado ningún personaje."
                    : `${name} aún no tiene personajes.`
                }
                action={
                  self
                    ? {
                        href: "/characters",
                        label: "Ir a Mis personajes",
                      }
                    : undefined
                }
              />
            ) : (
              <CharacterGrid
                list={p.characters}
                linked={self}
              />
            )}
          </Section>
        )}

        {tab === "amigos" && (
          <Section
            title="Amigos"
            visibility={p.privacy?.friends}
            isOwner={self}
          >
            {p.friends === null ? (
              <Hidden name={name} what="sus amigos" />
            ) : p.friends.length === 0 ? (
              <Empty
                text={
                  self
                    ? "Aún no tienes amigos en Roll2Go."
                    : `${name} aún no tiene amigos en Roll2Go.`
                }
                action={
                  self
                    ? {
                        href: "/social",
                        label: "Buscar jugadores",
                      }
                    : undefined
                }
              />
            ) : (
              <FriendGrid list={p.friends} />
            )}
          </Section>
        )}
      </div>
    </main>
  );
}

// -----------------------------------------------------------------------------
// Información del jugador
// -----------------------------------------------------------------------------

function PlayerInfo({ profile: p }: { profile: ProfilePage }) {
  return (
    <dl className="mt-6 grid gap-3 border-t border-line/80 pt-5 sm:grid-cols-2 lg:grid-cols-3">
      {p.lookingForGroup && (
        <div className="rounded-xl border border-brand/30 bg-brand/5 p-3.5">
          <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <Swords size={14} aria-hidden="true" />
            Partidas
          </dt>

          <dd className="mt-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white">
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 rounded-full bg-white"
              />
              Buscando grupo
            </span>
          </dd>
        </div>
      )}

      {p.favoriteSystems.length > 0 && (
        <div className="rounded-xl border border-line bg-surface/50 p-3.5">
          <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <Sparkles size={14} aria-hidden="true" />
            Juegos favoritos
          </dt>

          <dd className="mt-2 flex flex-wrap gap-1.5">
            {p.favoriteSystems.map((system) => (
              <Link
                key={system.id}
                href={`/systems/${system.id}`}
                className="rounded-full border border-line-strong bg-panel px-2.5 py-1 text-xs font-semibold text-fg transition-colors hover:border-brand-soft hover:text-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
              >
                {system.name}
              </Link>
            ))}
          </dd>
        </div>
      )}

      {p.playingSince !== null && (
        <div className="rounded-xl border border-line bg-surface/50 p-3.5">
          <dt className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <Dices size={14} aria-hidden="true" />
            Experiencia
          </dt>

          <dd className="mt-2 font-semibold text-fg">
            {experienceText(p.playingSince)}
          </dd>
        </div>
      )}
    </dl>
  );
}

// -----------------------------------------------------------------------------
// Avatar
// -----------------------------------------------------------------------------

function AvatarRing({
  url,
  lfg,
}: {
  url: string | null;
  lfg: boolean;
}) {
  return (
    <span
      className={[
        "block rounded-full p-1 shadow-lg",
        lfg ? "bg-brand" : "bg-line-strong",
      ].join(" ")}
      title={lfg ? "Buscando grupo" : undefined}
    >
      <span className="block rounded-full border-4 border-panel">
        <Avatar
          url={url}
          size={112}
          className="max-sm:!h-20 max-sm:!w-20"
        />
      </span>
    </span>
  );
}

// -----------------------------------------------------------------------------
// Metadatos
// -----------------------------------------------------------------------------

function Meta({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="inline-flex items-center gap-1.5">
      <Icon
        size={14}
        aria-hidden="true"
        className="shrink-0 text-muted"
      />
      <span className="sr-only">{label}: </span>
      <span>{children}</span>
    </li>
  );
}

// -----------------------------------------------------------------------------
// Secciones
// -----------------------------------------------------------------------------

function Section({
  title,
  visibility,
  isOwner,
  children,
}: {
  title: string;
  visibility?: Visibility;
  isOwner: boolean;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      {/* La configuración de privacidad solo debe verla el propietario */}
      {isOwner && visibility && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface/50 px-3.5 py-3">
          <p className="flex items-center gap-2 text-xs text-muted">
            <Eye size={14} aria-hidden="true" />
            Visible para:
            <strong className="font-semibold text-fg">
              {visibilityLabel(visibility)}
            </strong>
          </p>

          <Link
            href="/settings/profile#privacidad"
            className="text-xs font-semibold text-brand-soft transition-colors hover:text-fg"
          >
            Cambiar privacidad
          </Link>
        </div>
      )}

      {children}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Estados vacíos y contenido privado
// -----------------------------------------------------------------------------

function Hidden({
  name,
  what,
}: {
  name: string;
  what: string;
}) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-surface/30 p-8 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface text-muted">
        <Lock size={18} aria-hidden="true" />
      </span>

      <p className="text-sm text-muted">
        {name} no comparte {what}.
      </p>
    </div>
  );
}

function Empty({
  text,
  action,
}: {
  text: string;
  action?: {
    href: string;
    label: string;
  };
}) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-surface/30 p-8 text-center">
      <p className="max-w-md text-sm text-muted">
        {text}
      </p>

      {action && (
        <Link
          href={action.href}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft transition-colors hover:text-fg"
        >
          {action.label}
          <ChevronRight size={15} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Resumen
// -----------------------------------------------------------------------------

function Summary({
  profile: p,
  href,
}: {
  profile: ProfilePage;
  href: (tab: ProfileTab) => string;
}) {
  const self = p.viewer === "self";

  const featured =
    p.characters?.filter((character) => character.status !== "npc").slice(0, 4) ??
    null;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      {/* Personajes destacados */}
      <section aria-labelledby="featured-title" className="min-w-0">
        <SectionHeading
          id="featured-title"
          title="Personajes destacados"
          action={
            featured && featured.length > 0
              ? {
                  href: href("personajes"),
                  label: "Ver todos",
                }
              : undefined
          }
        />

        {featured === null ? (
          <Hidden
            name={p.displayName}
            what="sus personajes"
          />
        ) : featured.length === 0 ? (
          <Empty
            text={
              self
                ? "Tus personajes aparecerán aquí cuando crees uno."
                : `${p.displayName} aún no tiene personajes.`
            }
            action={
              self
                ? {
                    href: "/characters",
                    label: "Crear un personaje",
                  }
                : undefined
            }
          />
        ) : (
          <CharacterGrid
            list={featured}
            linked={self}
          />
        )}
      </section>

      {/* Amigos */}
      <aside
        aria-labelledby="friends-title"
        className="min-w-0 border-t border-line pt-6 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"
      >
        <SectionHeading
          id="friends-title"
          title="Amigos"
          action={
            p.friends && p.friends.length > 0
              ? {
                  href: href("amigos"),
                  label: "Ver todos",
                }
              : undefined
          }
        />

        {p.friends === null ? (
          <Hidden
            name={p.displayName}
            what="sus amigos"
          />
        ) : p.friends.length === 0 ? (
          <p className="rounded-lg bg-surface/30 p-3 text-sm leading-relaxed text-muted">
            {self ? (
              <>
                Aún no tienes amigos.
                {" "}
                <Link
                  href="/social"
                  className="font-semibold text-brand-soft hover:text-fg"
                >
                  Buscar jugadores
                </Link>
              </>
            ) : (
              "Aún no tiene amigos en Roll2Go."
            )}
          </p>
        ) : (
          <ul className="space-y-1">
            {p.friends.slice(0, 6).map((friend) => (
              <li key={friend.id}>
                <FriendRow friend={friend} />
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  );
}

function SectionHeading({
  id,
  title,
  action,
}: {
  id: string;
  title: string;
  action?: {
    href: string;
    label: string;
  };
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2
        id={id}
        className="font-heading text-lg font-bold text-fg"
      >
        {title}
      </h2>

      {action && (
        <Link
          href={action.href}
          scroll={false}
          className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-soft transition-colors hover:text-fg"
        >
          {action.label}
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Fila de amigo
// -----------------------------------------------------------------------------

function FriendRow({ friend }: { friend: UserCard }) {
  return (
    <Link
      href={`/users/${friend.username}`}
      className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
    >
      <Avatar
        url={friend.avatarUrl}
        size={38}
      />

      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold text-fg transition-colors group-hover:text-brand-soft">
          {friend.displayName}
        </span>

        <span className="block truncate text-xs text-muted">
          @{friend.username}
        </span>
      </span>

      <ChevronRight
        size={15}
        aria-hidden="true"
        className="shrink-0 text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
      />
    </Link>
  );
}

// -----------------------------------------------------------------------------
// Galería de personajes
// -----------------------------------------------------------------------------

function CharacterGrid({
  list,
  linked,
}: {
  list: ProfileCharacter[];
  linked: boolean;
}) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(260px,100%),1fr))] gap-3">
      {list.map((character) => (
        <li key={character.id}>
          <CharacterCard
            character={character}
            linked={linked}
          />
        </li>
      ))}
    </ul>
  );
}

function CharacterCard({
  character: c,
  linked,
}: {
  character: ProfileCharacter;
  linked: boolean;
}) {
  const content = (
    <>
      {/* Retrato */}
      <span className="relative flex h-[76px] w-[76px] shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-linear-to-br from-line/60 to-surface text-lg font-bold text-muted">
        {c.portraitUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={c.portraitUrl}
            alt=""
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : c.classes[0]?.icon ? (
          <MaskIcon
            src={classGlyphSrc(c.classes[0].icon)}
            size={36}
            className="opacity-60"
          />
        ) : (
          initialsOf(c.name)
        )}
      </span>

      {/* Información */}
      <span className="flex min-w-0 flex-1 flex-col justify-center">
        <span className="truncate font-heading font-extrabold text-fg transition-colors group-hover:text-brand-soft">
          {c.name}
        </span>

        {c.species && (
          <span className="mt-0.5 truncate text-sm text-muted">
            {c.species}
          </span>
        )}

        {c.classes.length > 0 && (
          <span className="mt-0.5 truncate text-sm font-semibold text-fg">
            {c.classes
              .map((item) =>
                `${item.name}${item.level ? ` ${item.level}` : ""}`
              )
              .join(" / ")}
          </span>
        )}

        <span className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
          <span className="truncate">
            {c.systemName}
          </span>

          {c.status !== "active" && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-line-strong px-1.5 py-0.5">
              <StatusIcon
                status={c.status}
                size={11}
              />
              {STATUS_LABEL[c.status]}
            </span>
          )}
        </span>
      </span>

      {linked && (
        <ChevronRight
          size={16}
          aria-hidden="true"
          className="mt-1 shrink-0 text-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100"
        />
      )}
    </>
  );

  const cardClass = [
    "group flex min-w-0 gap-3 rounded-xl border border-line bg-panel p-3.5",
    "transition-all duration-200",
    linked
      ? "hover:-translate-y-0.5 hover:border-brand-soft hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
      : "hover:border-line-strong",
  ].join(" ");

  return (
    <div>
      {linked ? (
        <Link
          href={`/characters/${c.id}`}
          className={cardClass}
        >
          {content}
        </Link>
      ) : (
        <div className={cardClass}>
          {content}
        </div>
      )}
    </div>
  );
}

// -----------------------------------------------------------------------------
// Galería de amigos
// -----------------------------------------------------------------------------

function FriendGrid({ list }: { list: UserCard[] }) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(200px,100%),1fr))] gap-3">
      {list.map((friend) => (
        <li key={friend.id}>
          <Link
            href={`/users/${friend.username}`}
            className="group flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3 transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-soft hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
          >
            <Avatar
              url={friend.avatarUrl}
              size={44}
            />

            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold text-fg transition-colors group-hover:text-brand-soft">
                {friend.displayName}
              </span>

              <span className="block truncate text-xs text-muted">
                @{friend.username}
              </span>
            </span>

            <ChevronRight
              size={15}
              aria-hidden="true"
              className="shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}
