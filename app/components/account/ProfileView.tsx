
import Link from "next/link";
import {
  Dices,
  Eye,
  Lock,
  Pencil,
  Sparkles,
  Swords,
  ChevronRight,
} from "lucide-react";
import type { ReactNode } from "react";

import Avatar from "@/app/components/ui/Avatar";
import MaskIcon from "@/app/components/ui/MaskIcon";
import ProfileActions from "@/app/components/social/ProfileActions";
import { StatusIcon } from "@/app/components/characters/sheet/StatusBadge";

import { classGlyphSrc } from "@/lib/utils/icons";
import { initialsOf } from "@/lib/utils/initials";
import {
  VISIBILITIES,
  bannerImageStyle,
  experienceOf,
  type ProfilePreview,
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

  // En «Ver como visitante», las pestañas conservan el visitante simulado
  const href = (target: ProfileTab) => {
    const q = new URLSearchParams();
    if (target !== "resumen") q.set("tab", target);
    if (p.preview) q.set("as", p.preview);
    const qs = q.toString();
    return qs ? `${base}?${qs}` : base;
  };

  const hasPlayerInfo =
    p.favoriteSystems.length > 0 ||
    p.playingSince !== null;
  // Con poca información, la cabecera se encoge
  const compact = !p.bio && !hasPlayerInfo;

  return (
    <div className="mx-auto w-full max-w-app px-4 py-6 sm:px-5 sm:py-10">
      {p.preview && <PreviewBar preview={p.preview} tab={tab} />}

      {/* ------------------------------------------------------------------ */}
      {/* Cabecera del perfil                                                */}
      {/* ------------------------------------------------------------------ */}

      <section
        aria-labelledby="profile-name"
        className="relative overflow-hidden rounded-xl border border-line bg-panel shadow-sm animate-fade-up"
      >
        {/* Identidad: la portada solo ocupa esta franja, así nunca queda detrás de la biografía ni de los datos */}
        <div className="relative isolate">
          {p.bannerUrl && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute inset-y-0 right-0 z-0 w-full overflow-hidden sm:w-[60%] ${p.bannerAnimated ? "motion-reduce:hidden" : ""}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.bannerUrl}
                alt=""
                style={bannerImageStyle(p.bannerFocus)}
                className="
                  h-full w-full object-cover
                  opacity-30 sm:opacity-85
                  [mask-image:linear-gradient(to_right,transparent,black_50%)]
                "
              />
              {/* Velo lateral: garantiza contraste del texto que pueda quedar sobre el arte */}
              <span className="absolute inset-0 bg-linear-to-r from-panel via-panel/40 to-transparent sm:via-transparent" />
            </div>
          )}

        <div className={`relative z-10 ${compact ? "p-5 sm:p-6" : "p-5 sm:p-7 lg:p-8"}`}>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:gap-7">
            {/* Avatar */}
            <div className="w-fit shrink-0">
              {self && !p.preview ? (
                <Link
                  href="/settings/profile"
                  className="group relative block w-fit rounded-full outline-none focus-visible:ring-2 focus-visible:ring-brand-soft focus-visible:ring-offset-4 focus-visible:ring-offset-panel"
                  aria-label="Cambiar foto de perfil"
                >
                  <AvatarRing
                    lfg={p.lookingForGroup}
                    url={p.avatarUrl}
                    compact={compact}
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
                  compact={compact}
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

              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm font-medium text-muted">
                <span>@{p.username}</span>
                {p.lookingForGroup && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-brand bg-brand/10 px-2.5 py-0.5 text-xs font-bold text-fg">
                    <Swords size={13} className="text-brand-soft" aria-hidden="true" />
                    Buscando grupo
                  </span>
                )}
              </p>

              <span
                aria-hidden="true"
                className="mt-3 block h-0.5 w-12 rounded-full bg-brand"
              />

              {/* Metadatos con su etiqueta a la vista: los iconos solos se leían mal (auditoría UI/UX 30-11, PROF-03) */}
              <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
                {p.pronouns && <Meta label="Pronombres">{p.pronouns}</Meta>}
                {p.location && <Meta label="Ubicación">{p.location}</Meta>}
                <Meta label="Miembro desde">{monthYear(p.memberSince)}</Meta>
              </dl>
            </div>

            {/* Acciones */}
            <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
              {p.preview ? null : self ? (
                <>
                <Link
                  href="/profile?as=public"
                  className="inline-flex items-center justify-center gap-2 rounded-md border border-line-strong bg-panel px-4 py-2.5 font-heading text-sm font-bold text-fg transition-colors hover:border-fg"
                >
                  <Eye size={15} aria-hidden="true" />
                  Ver como visitante
                </Link>
                <Link
                  href="/settings/profile"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-brand px-4 py-2.5 font-heading text-sm font-bold text-white shadow-sm transition-colors hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft focus-visible:ring-offset-2 focus-visible:ring-offset-panel"
                >
                  <Pencil size={15} aria-hidden="true" />
                  Editar perfil
                </Link>
                </>
              ) : (
                <ProfileActions
                  username={p.username}
                  displayName={name}
                  relation={p.relation}
                  blockedByMe={p.blockedByMe}
                  blockedByThem={p.blockedByThem}
                />
              )}
            </div>
          </div>

        </div>
        </div>

        {/* Información adicional del jugador, en su propia franja (sin arte detrás): biografía y perfil de jugador */}
        {(p.bio || hasPlayerInfo || (self && !p.preview && !p.lookingForGroup)) && (
        <div className="relative z-10 border-t border-line bg-surface/40 px-5 py-5 sm:px-7 lg:px-8">
          <div className={p.bio && hasPlayerInfo ? "grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-8" : ""}>
          {p.bio && (
            <p className="max-w-[68ch] whitespace-pre-wrap break-words leading-relaxed text-fg">
              {p.bio}
            </p>
          )}

          {hasPlayerInfo ? (
            <PlayerInfo profile={p} stacked={!!p.bio} />
          ) : self && !p.preview && !p.lookingForGroup ? (
            <div className={`flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between ${p.bio ? "mt-5 border-t border-line pt-4" : ""}`}>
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
        </div>
        )}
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
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-soft",
                  current
                    ? "border-brand text-fg"
                    : "border-transparent text-muted hover:border-line-strong hover:text-fg",
                ].join(" ")}
              >
                {tabLabel(item)}

                {count !== null && (
                  <span
                    className="min-w-5 rounded-full bg-surface px-1.5 py-0.5 text-center text-xs tabular-nums text-muted"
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
    </div>
  );
}

// -----------------------------------------------------------------------------
// Información del jugador
// -----------------------------------------------------------------------------

/** `stacked`: junto a la biografía, en una columna estrecha (una tarjeta bajo otra desde `lg`). */
function PlayerInfo({ profile: p, stacked = false }: { profile: ProfilePage; stacked?: boolean }) {
  const experience = p.playingSince !== null ? experienceOf(p.playingSince) : null;
  return (
    <dl className={`grid gap-3 sm:grid-cols-2 ${stacked ? "lg:grid-cols-1" : ""}`}>
      {p.favoriteSystems.length > 0 && (
        <div className="rounded-xl border border-line bg-panel p-3.5">
          <dt className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Sparkles size={14} aria-hidden="true" />
            Juegos favoritos
          </dt>

          <dd className="mt-2 flex flex-wrap gap-1.5">
            {p.favoriteSystems.map((system) => (
              <Link
                key={system.id}
                href={`/systems/${system.id}`}
                className="rounded-full border border-line-strong bg-panel px-2.5 py-1 text-xs font-semibold text-fg transition-colors hover:border-brand-soft hover:text-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft"
              >
                {system.name}
              </Link>
            ))}
          </dd>
        </div>
      )}

      {experience && (
        <div className="rounded-xl border border-line bg-panel p-3.5">
          <dt className="flex items-center gap-2 text-sm font-semibold text-muted">
            <Dices size={14} aria-hidden="true" />
            Experiencia
          </dt>

          <dd className="mt-2">
            <span className="block font-semibold text-fg">{experience.main}</span>
            <span className="block text-xs text-muted">{experience.detail}</span>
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
  compact = false,
}: {
  url: string | null;
  lfg: boolean;
  compact?: boolean;
}) {
  return (
    <span
      className={[
        "block w-fit rounded-full p-1 shadow-sm",
        lfg ? "bg-brand" : "bg-line-strong",
      ].join(" ")}
      title={lfg ? "Buscando grupo" : undefined}
    >
      <span className="block rounded-full border-4 border-panel">
        <Avatar
          url={url}
          size={compact ? 88 : 112}
          className="max-sm:!h-20 max-sm:!w-20"
        />
      </span>
    </span>
  );
}

// -----------------------------------------------------------------------------
// Metadatos
// -----------------------------------------------------------------------------

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="truncate text-sm font-semibold text-fg">{children}</dd>
    </div>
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

  const recent =
    p.characters?.filter((character) => character.status !== "npc").slice(0, 4) ??
    null;
  // Destacados elegidos por el dueño (PROF-02); sin ellos, los recientes
  const chosen = p.featured && p.featured.length > 0 ? p.featured : null;
  const featured = chosen ?? recent;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_19rem]">
      {/* Destacados o, si no eligió ninguno, personajes recientes (los últimos que ha tocado) */}
      <section aria-labelledby="featured-title" className="min-w-0">
        <SectionHeading
          id="featured-title"
          title={chosen ? "Personajes destacados" : "Personajes recientes"}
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
        ) : chosen ? (
          <FeaturedGrid list={chosen} linked={self} />
        ) : (
          <>
            <CharacterGrid
              list={featured}
              linked={self}
            />
            {self && (
              <p className="mt-3 text-sm text-muted">
                <Link href="/settings/profile#jugador" className="font-semibold text-brand-soft hover:underline">Elige tus destacados</Link>{" "}
                para mostrar en grande hasta tres personajes.
              </p>
            )}
          </>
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
      className="group flex items-center gap-3 rounded-lg p-2 transition-colors hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft"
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

/* Destacados: tarjetas altas con el retrato grande (3:4) y el nombre encima; sin retrato, el emblema de la clase. */
function FeaturedGrid({ list, linked }: { list: ProfileCharacter[]; linked: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {list.map((c) => {
        const card = (
          <>
            <span className="absolute inset-0 grid place-items-center bg-linear-to-br from-line/60 to-surface text-3xl font-bold text-muted">
              {c.portraitUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.portraitUrl} alt="" loading="lazy" className="size-full object-cover object-top transition-transform duration-300 group-hover:scale-105" />
              ) : c.classes[0]?.icon ? (
                <MaskIcon src={classGlyphSrc(c.classes[0].icon)} size={72} className="opacity-50" />
              ) : (
                initialsOf(c.name)
              )}
            </span>
            <span className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/85 via-black/55 to-transparent px-3 pb-3 pt-10">
              <span className="block truncate font-heading text-lg font-extrabold text-white">{c.name}</span>
              <span className="block truncate text-sm text-white/80">
                {[c.species, c.classes.map((k) => `${k.name}${k.level ? ` ${k.level}` : ""}`).join(" / ")].filter(Boolean).join(" · ")}
              </span>
            </span>
          </>
        );
        const shape = "group relative block aspect-[3/4] overflow-hidden rounded-xl border border-line bg-panel";
        return (
          <li key={c.id}>
            {linked ? (
              <Link href={`/characters/${c.id}`} className={`${shape} transition-colors hover:border-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft`}>
                {card}
              </Link>
            ) : (
              <div className={shape}>{card}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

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
      ? " hover:border-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft"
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
            className="group flex min-w-0 items-center gap-3 rounded-xl border border-line bg-panel p-3 transition-all duration-200 hover:border-brand-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-soft"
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

// -----------------------------------------------------------------------------
// Ver como visitante
// -----------------------------------------------------------------------------

const PREVIEWS: { id: ProfilePreview | null; label: string }[] = [
  { id: "public", label: "Alguien que no es tu amigo" },
  { id: "friend", label: "Un amigo" },
  { id: null, label: "Tú" },
];

function PreviewBar({ preview, tab }: { preview: ProfilePreview; tab: ProfileTab }) {
  const link = (as: ProfilePreview | null) => {
    const q = new URLSearchParams();
    if (tab !== "resumen") q.set("tab", tab);
    if (as) q.set("as", as);
    const qs = q.toString();
    return qs ? `/profile?${qs}` : "/profile";
  };
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-line-strong bg-panel p-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2 text-sm text-fg">
        <Eye size={16} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
        <span>
          Vista previa: así ve tu perfil {preview === "friend" ? "un amigo" : "alguien que no es tu amigo"}.
          <span className="block text-muted">Con lo que tienes guardado. Las acciones están desactivadas.</span>
        </span>
      </p>
      <nav aria-label="Ver el perfil como" className="flex flex-wrap gap-1.5">
        {PREVIEWS.map((o) => {
          const on = o.id === preview;
          return (
            <Link
              key={o.label}
              href={link(o.id)}
              scroll={false}
              aria-current={on ? "page" : undefined}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                on ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:text-fg"
              }`}
            >
              {o.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
