import Link from "next/link";
import { CalendarClock, CalendarPlus, Hourglass, User as UserIcon, Users } from "lucide-react";
import { initialsOf } from "@/lib/utils/initials";
import Avatar from "@/app/components/ui/Avatar";
import SessionDate from "@/app/components/campaigns/SessionDate";
import type { MyCampaignCharacter } from "@/lib/shared/campaignViews";
import { systemById } from "@/lib/utils/systems";

export type CampaignCardData = {
  id: string;
  name: string;
  systemId: string;
  systemName: string;
  status: string;
  imageId: string | null;
  logoId: string | null;
  shortDescription: string;
  players: number; // sin contar al DM
  mine: boolean; // el usuario es el DM
  /** Tu personaje en la campaña (si juegas). */
  character: MyCampaignCharacter | null;
  /** Solicitudes de personaje por aprobar (solo si diriges). */
  pending: number;
  /** Próxima sesión, si es futura. */
  nextSessionAt: string | null;
};

type Owner = { username: string; displayName: string; avatarUrl: string | null };

/* Tarjeta de «Mis campañas». Entera abre la campaña (enlace estirado del título); los enlaces del pie (ficha, DM)
   quedan por encima. Responde a lo que se mira antes de entrar: cuándo se juega, con quién y qué está pendiente.
   En Inicio (`variant="home"`), sin portada propia lleva la ilustración de su sistema atenuada en vez de las iniciales,
   y el rol (Director o Jugador) y el estado van siempre arriba, en la misma posición en todas las tarjetas. */
export default function CampaignCard({
  campaign: c,
  owner,
  index,
  headingLevel = 2,
  variant = "list",
}: {
  campaign: CampaignCardData;
  owner: Owner | null;
  index: number;
  /** 3 cuando la tarjeta va dentro de una sección con su propio h2 (Inicio). */
  headingLevel?: 2 | 3;
  variant?: "list" | "home";
}) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const base = `/campaigns/${c.id}`;
  const home = variant === "home";
  // Sin portada propia, la ilustración del sistema (atenuada) en lugar de unas iniciales sobre gris (CAMP-06)
  const systemCover = !c.imageId ? (systemById(c.systemId)?.image ?? null) : null;
  const chip = "rounded-full border border-line-strong bg-surface/90 px-2.5 py-0.5 text-meta font-semibold text-fg";
  return (
    <article
      style={{ animationDelay: `${Math.min(index, 12) * 40}ms` }}
      className="group relative flex animate-fade-up flex-col overflow-hidden rounded-xl border border-line bg-panel transition-colors duration-200 hover:border-line-strong has-[a:focus-visible]:border-brand-soft"
    >
      <div className="relative h-32 overflow-hidden bg-surface">
        {c.imageId ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/images/${c.imageId}`} alt="" loading="lazy" className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
        ) : systemCover ? (
          // Portada por defecto: la ilustración del sistema, atenuada para que se note que no es la de la campaña
          // eslint-disable-next-line @next/next/no-img-element
          <img src={systemCover} alt="" loading="lazy" className="h-full w-full object-cover object-right opacity-40 saturate-75 transition-opacity group-hover:opacity-55" />
        ) : !c.logoId && (
          <span aria-hidden="true" className="flex h-full items-center justify-center text-4xl font-bold text-muted">
            {initialsOf(c.name)}
          </span>
        )}
        {c.logoId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={`/api/images/${c.logoId}`} alt="" loading="lazy" className="absolute bottom-2 left-2 h-14 w-14 rounded-lg bg-surface object-cover shadow-sm" />
        )}
        {home ? (
          <span className="absolute right-2 top-2 flex gap-1.5">
            <span className={chip}>{c.mine ? "Director" : "Jugador"}</span>
            <span className={chip}>{c.status === "inactive" ? "Inactiva" : "Activa"}</span>
          </span>
        ) : c.status === "inactive" && (
          <span className="absolute right-2 top-2 rounded-full border border-line-strong bg-surface/90 px-2.5 py-0.5 text-xs font-semibold text-fg">
            Inactiva
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        <Heading className="line-clamp-2 font-heading text-xl font-extrabold leading-tight text-fg wrap-anywhere">
          <Link href={base} className="outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-brand-soft">
            {c.name}
          </Link>
        </Heading>
        <p className={`mt-1 flex flex-wrap items-center gap-x-1.5 text-muted ${home ? "text-meta" : "text-xs"}`}>
          <span>{c.systemName}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Users size={12} aria-hidden="true" /> {c.players} {c.players === 1 ? "jugador" : "jugadores"}
          </span>
        </p>
        {c.shortDescription && <p className="mt-2 line-clamp-2 text-sm text-muted">{c.shortDescription}</p>}

        {c.nextSessionAt && (
          <p className="mt-3 flex items-center gap-2 text-sm text-fg">
            <CalendarClock size={16} className="shrink-0 text-brand-soft" aria-hidden="true" />
            <span>Próxima sesión: <strong className="font-semibold"><SessionDate iso={c.nextSessionAt} /></strong></span>
          </p>
        )}

        {/* El pie queda por encima del enlace estirado para que sus enlaces se puedan pulsar */}
        <div className="pointer-events-none relative z-10 mt-auto space-y-3 pt-4 [&_a]:pointer-events-auto">
          {c.mine ? (
            // Próxima acción del DM: primero lo que espera respuesta, luego poner fecha a la siguiente partida
            c.pending > 0 ? (
              <Link href={`${base}/characters`} className="flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-soft hover:underline">
                <Hourglass size={14} aria-hidden="true" />
                {c.pending} {c.pending === 1 ? "personaje por aprobar" : "personajes por aprobar"}
              </Link>
            ) : !c.nextSessionAt && c.status !== "inactive" ? (
              <Link href={`${base}#proxima-sesion`} className="flex min-h-10 items-center gap-2 text-sm text-muted hover:text-fg">
                <CalendarPlus size={14} aria-hidden="true" /> Sin próxima sesión · <span className="font-semibold text-brand-soft">Fijarla</span>
              </Link>
            ) : null
          ) : c.character ? (
            <Link
              href={c.character.pending ? `${base}/characters` : `/characters/${c.character.id}`}
              className="flex min-h-11 items-center gap-3 rounded-md border border-line bg-surface px-3 py-2 transition-colors hover:border-line-strong"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-panel text-muted">
                {c.character.portraitUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={c.character.portraitUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserIcon size={16} aria-hidden="true" />
                )}
              </span>
              <span className="min-w-0 flex-1 text-sm">
                <span className="block truncate">
                  Juegas con <strong className="font-semibold text-fg">{c.character.name}</strong>
                </span>
                <span className="block truncate text-xs text-muted">
                  {c.character.pending ? "Pendiente de que el DM lo acepte" : c.character.summary || "Abrir ficha"}
                </span>
              </span>
              {!c.character.pending && <span className="shrink-0 text-xs font-semibold text-brand-soft">Abrir ficha</span>}
            </Link>
          ) : (
            <Link href={`${base}/characters`} className="flex items-center gap-2 text-sm text-muted hover:text-fg">
              <UserIcon size={14} aria-hidden="true" /> Aún no tienes personaje · <span className="font-semibold text-brand-soft">Elegir</span>
            </Link>
          )}

          <div className="flex items-center justify-between gap-3 text-sm">
            {c.mine ? (
              // En Inicio el rol ya va arriba
              !home && <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-semibold text-fg">Diriges</span>
            ) : owner ? (
              <Link href={`/users/${owner.username}`} className="group/dm flex min-w-0 items-center gap-2 text-muted">
                <Avatar url={owner.avatarUrl} size={24} crown />
                <span className="truncate">
                  DM: <span className="font-semibold text-fg group-hover/dm:underline">{owner.displayName}</span>
                </span>
              </Link>
            ) : (
              <span className="flex items-center gap-2 text-muted">
                <Avatar url={null} size={24} crown /> DM: cuenta eliminada
              </span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}
