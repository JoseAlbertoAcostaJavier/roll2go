import { Fragment } from "react";
import Link from "next/link";
import { BookOpen, ChevronRight, CircleAlert, ScrollText, ShieldAlert, User as UserIcon, UserRound } from "lucide-react";
import Bbcode from "@/app/components/ui/Bbcode";
import Avatar from "@/app/components/ui/Avatar";
import LocalDate from "@/app/components/ui/LocalDate";
import DmNotes from "@/app/components/campaigns/DmNotes";
import MilestoneLevelUp from "@/app/components/campaigns/MilestoneLevelUp";
import NextSessionCard from "@/app/components/campaigns/NextSessionCard";
import QuickRsvp from "@/app/components/campaigns/QuickRsvp";
import PrepChecklist from "@/app/components/campaigns/PrepChecklist";
import ReadMore from "@/app/components/campaigns/ReadMore";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { campaignOverview, latestSessionSummary } from "@/lib/server/campaigns/queries";

const h2 = "font-heading text-lg font-bold";
const aside = "min-w-0 border-t border-line pt-5";

/* Resumen de la campaña: lo que se mira cada semana arriba (próxima sesión, qué pasó la última vez y el grupo) y la
   historia, las reglas y la sesión 0 después. */
export default async function CampaignOverviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { session, campaign, isDm } = await getCampaignAccess(id);
  const [overview, last] = await Promise.all([
    campaignOverview(campaign, isDm, session.id),
    latestSessionSummary(campaign, session.id, isDm),
  ]);
  const { notes, ownerId, people, bookNames, sharedBooks, nextSession, hadSession, safety, party, pending, myPending, withoutCharacter } = overview;

  const ch = campaign.characters;
  const characterText = !ch?.allowed
    ? "No se pueden añadir personajes."
    : ch.internal && ch.external
      ? "Se pueden crear en la campaña o traer de fuera (el DM acepta los de fuera)."
      : ch.internal
        ? "Solo se pueden crear desde la campaña."
        : "Solo se pueden traer de fuera (el DM los acepta).";
  const hasSafety = !!(safety.tone || safety.lines || safety.veils);
  const ownCharacter = party.find((c) => c.isOwn) ?? null;
  const partyLevel = party.reduce((max, c) => Math.max(max, c.level), 0);
  const peopleLite = people.map((p) => ({ id: p.id, displayName: p.displayName }));
  // Al crear la campaña solo se pide lo imprescindible: hasta la primera partida, el DM ve qué le queda por preparar
  const prep = isDm && !hadSession
    ? [
        { label: "Añadir una portada", href: `/campaigns/${id}/edit#sec-presentation`, done: !!campaign.imageId },
        { label: "Contar de qué va la campaña", href: `/campaigns/${id}/edit#sec-presentation`, done: !!campaign.description },
        { label: "Acordar la sesión 0", href: `/campaigns/${id}/edit#sec-safety`, done: hasSafety },
        { label: "Invitar a los jugadores", href: `/campaigns/${id}/members`, done: people.length > 1 },
      ]
    : null;

  const names = (list: string[]) =>
    list.length <= 2 ? list.join(" y ") : `${list.slice(0, 2).join(", ")} y ${list.length - 2} más`;
  const attention: { text: string; href: string }[] = isDm
    ? [
        ...(pending > 0
          ? [{
              text: pending === 1 ? "Un personaje espera tu aprobación" : `${pending} personajes esperan tu aprobación`,
              href: `/campaigns/${id}/characters`,
            }]
          : []),
        ...(withoutCharacter.length > 0
          ? [{
              text: `${names(withoutCharacter)} ${withoutCharacter.length === 1 ? "aún no tiene" : "aún no tienen"} personaje`,
              href: `/campaigns/${id}/characters`,
            }]
          : []),
      ]
    : !party.some((c) => c.isOwn) && !myPending && campaign.characters?.allowed
      ? [{ text: "Aún no tienes personaje en esta campaña: créalo o trae uno", href: `/campaigns/${id}/characters` }]
      : [];

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      {/* Columna principal */}
      <div className="min-w-0 space-y-8">
        {/* Lo que espera una decisión del DM va lo primero; si no hay nada, no ocupa sitio. En tono de aviso, no de error: es
            una tarea pendiente (auditoría UI/UX 30-11, CAMP-03) */}
        {attention.length > 0 && (
          <section aria-labelledby="attention-title" className="rounded-xl border border-warning/40 bg-warning/10 p-4">
            <h2 id="attention-title" className="mb-1 flex items-center gap-2 font-heading font-bold">
              <CircleAlert size={16} className="text-warning" aria-hidden="true" /> Te toca
            </h2>
            <ul>
              {attention.map((a) => (
                <li key={a.text}>
                  <Link href={a.href} className="group flex min-h-10 items-center gap-2 rounded-md text-sm text-fg hover:underline">
                    <span className="flex-1">{a.text}</span>
                    <ChevronRight size={16} className="shrink-0 text-muted group-hover:text-fg" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Lo del jugador primero: su personaje en esta mesa, con la ficha y sus notas a un clic. El DM ya tiene su columna
            (Pantalla del DM, notas del DM); el jugador no tenía nada propio en el Resumen (auditoría UI/UX 30-11, CAMP-05) */}
        {!isDm && ownCharacter && (
          <section aria-labelledby="my-character-title" className="flex flex-wrap items-center gap-4 rounded-xl border border-line bg-panel p-4 sm:p-5">
            <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-strong bg-surface text-muted">
              {ownCharacter.portraitUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={ownCharacter.portraitUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <UserIcon size={24} aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-muted">Tu personaje en {campaign.name}</p>
              <h2 id="my-character-title" className="truncate font-heading text-xl font-extrabold text-fg">{ownCharacter.name}</h2>
              <p className="truncate text-sm text-muted">{ownCharacter.summary || "Sin clase"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href={`/characters/${ownCharacter.id}`} className="inline-flex min-h-10 items-center gap-1.5 rounded-md border border-line-strong px-3 text-sm font-semibold text-fg transition-colors hover:bg-surface">
                <ScrollText size={16} aria-hidden="true" /> Abrir ficha
              </Link>
              <Link href={`/campaigns/${id}/log?v=mine`} className="inline-flex min-h-10 items-center px-2 text-sm font-semibold text-muted hover:text-fg hover:underline">
                Mis notas
              </Link>
            </div>
            {/* Responder a la próxima sesión sin bajar hasta su tarjeta */}
            {nextSession && (
              <QuickRsvp
                campaignId={id}
                at={nextSession.at}
                initial={nextSession.rsvp.find((r) => r.userId === session.id)?.answer ?? null}
              />
            )}
          </section>
        )}

        <NextSessionCard
          campaignId={id}
          session={nextSession}
          isDm={isDm}
          userId={session.id}
          people={peopleLite}
          dmId={ownerId}
          hadSession={hadSession}
        />

        {prep && <PrepChecklist items={prep} />}

        {/* Previamente en… */}
        <section aria-labelledby="last-title">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="last-title" className={h2}>Previamente en {campaign.name}</h2>
            {last && (
              <Link href={`/campaigns/${id}/log?v=sessions`} className="inline-flex min-h-10 items-center text-sm font-semibold text-muted hover:text-fg hover:underline">
                Todas las sesiones
              </Link>
            )}
          </div>
          {last ? (
            <article>
              <p className="mb-1 text-sm text-muted">
                {last.sessionNumber !== null ? `Sesión ${last.sessionNumber}` : "Última sesión"} · <LocalDate iso={last.playedAt} withTime={false} />
              </p>
              <h3 className="mb-3 break-words font-heading text-lg font-bold">{last.title}</h3>
              <ReadMore collapsedHeight={140}>
                <Bbcode source={last.content} className="text-sm" variant="user" />
              </ReadMore>
            </article>
          ) : (
            <div className="text-sm text-muted">
              <p>Todavía no hay ningún resumen de sesión.</p>
              <Link href={`/campaigns/${id}/log/new?tipo=sesion`} className="mt-2 inline-flex min-h-10 items-center font-semibold text-muted hover:text-fg hover:underline">
                <ScrollText size={14} className="mr-1.5" aria-hidden="true" /> Escribir el resumen de la última partida
              </Link>
            </div>
          )}
        </section>

        {/* El grupo */}
        <section aria-labelledby="party-title" className="border-t border-line pt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="party-title" className={h2}>El grupo</h2>
            <div className="flex flex-wrap items-center gap-2">
              {isDm && party.length > 0 && <MilestoneLevelUp campaignId={id} suggested={partyLevel + 1} />}
              <Link href={`/campaigns/${id}/characters`} className="inline-flex min-h-10 items-center px-1 text-sm font-semibold text-muted hover:text-fg hover:underline">
                {isDm ? "Pantalla del DM" : "Ver personajes"}
              </Link>
            </div>
          </div>
          {party.length === 0 ? (
            <p className="text-sm text-muted">
              Aún no hay personajes en la campaña.{" "}
              <Link href={`/campaigns/${id}/characters`} className="font-semibold text-muted hover:text-fg hover:underline">
                {isDm ? "Ver quién falta" : "Crear o traer el tuyo"}
              </Link>
            </p>
          ) : (
            <ul className="grid gap-2 sm:grid-cols-2">
              {party.map((c) => (
                <li key={c.id}>
                  <Link
                    href={`/characters/${c.id}`}
                    className={`flex min-h-14 items-center gap-3 rounded-md px-3 py-2 transition-colors hover:bg-surface ${
                      c.isOwn ? "bg-surface" : ""
                    }`}
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-panel text-muted">
                      {c.portraitUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.portraitUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : (
                        <UserIcon size={18} aria-hidden="true" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-heading font-bold text-fg">{c.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {c.summary || "Sin clase"} · {c.isOwn ? "tú" : (c.player ?? "cuenta eliminada")}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {(campaign.shortDescription || campaign.description) && (
          <section aria-labelledby="about-title" className="border-t border-line pt-6">
            <h2 id="about-title" className={`${h2} mb-3`}>Sobre la campaña</h2>
            {campaign.shortDescription && (
              <p className="mb-3 text-base text-muted wrap-anywhere">{campaign.shortDescription}</p>
            )}
            {campaign.description && (
              <ReadMore>
                <Bbcode source={campaign.description} variant="user" />
              </ReadMore>
            )}
          </section>
        )}
      </div>

      {/* Lateral: lo que se consulta de vez en cuando */}
      <aside className="min-w-0 space-y-6" aria-label="Datos de la campaña">
        {isDm && <DmNotes campaignId={id} initial={notes ?? ""} />}

        <section aria-labelledby="people-title" className={aside}>
          <div className="mb-3 flex items-baseline justify-between gap-2">
            <h2 id="people-title" className="font-heading font-bold">Participantes</h2>
            <Link href={`/campaigns/${id}/members`} className="inline-flex min-h-10 items-center text-sm text-muted hover:text-fg hover:underline">
              Ver todos
            </Link>
          </div>
          <ul className="flex flex-wrap gap-2">
            {people.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/users/${p.username}`}
                  title={p.id === ownerId ? `${p.displayName} (DM)` : p.displayName}
                  className="flex min-h-10 items-center gap-2 rounded-md py-1 pl-1 pr-3 text-sm transition-colors hover:bg-surface"
                >
                  <Avatar url={p.avatarUrl} size={28} crown={p.id === ownerId} />
                  <span className="max-w-32 truncate">{p.displayName}</span>
                  {p.id === ownerId && <span className="text-xs font-semibold text-muted">DM</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="rules-title" className={aside}>
          <h2 id="rules-title" className="mb-3 font-heading font-bold">Reglas de mesa</h2>
          <dl className="space-y-3 text-sm">
            {/* Un solo <div> por término, con <dt> y <dd> como hijos directos (estructura válida de <dl>); el icono va
                dentro del término */}
            <div>
              <dt className="flex items-center gap-3 font-semibold">
                <BookOpen size={16} className="shrink-0 text-muted" aria-hidden="true" /> Libros
              </dt>
              <dd className="pl-7 text-muted">
                {bookNames === null
                  ? "Todos los libros."
                  : bookNames.length > 0
                    ? `Reglas básicas y ${bookNames.join(", ")}.`
                    : "Solo las reglas básicas."}
                {sharedBooks.length > 0 && (
                  <span className="mt-1 block">
                    Libros del director:{" "}
                    {sharedBooks.map((b, i) => (
                      <Fragment key={b.id}>
                        {i > 0 && ", "}
                        <Link href={`/systems/${encodeURIComponent(campaign.systemId)}/books/${b.id}`} className="text-brand-soft hover:underline">{b.name}</Link>
                      </Fragment>
                    ))}.
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="flex items-center gap-3 font-semibold">
                <UserRound size={16} className="shrink-0 text-muted" aria-hidden="true" /> Personajes
              </dt>
              <dd className="pl-7 text-muted">{characterText}</dd>
            </div>
          </dl>
        </section>

        {(hasSafety || isDm) && (
          <section aria-labelledby="safety-title" className={aside}>
            <h2 id="safety-title" className="mb-3 flex items-center gap-2 font-heading font-bold">
              <ShieldAlert size={16} className="text-muted" aria-hidden="true" /> Sesión 0
            </h2>
            {hasSafety ? (
              <dl className="space-y-3 text-sm">
                {safety.tone && (
                  <div>
                    <dt className="font-semibold">Tono</dt>
                    <dd className="whitespace-pre-wrap text-muted">{safety.tone}</dd>
                  </div>
                )}
                {safety.lines && (
                  <div>
                    <dt className="font-semibold">Líneas <span className="font-normal text-muted">(no aparecen)</span></dt>
                    <dd className="whitespace-pre-wrap text-muted">{safety.lines}</dd>
                  </div>
                )}
                {safety.veils && (
                  <div>
                    <dt className="font-semibold">Velos <span className="font-normal text-muted">(fuera de cámara)</span></dt>
                    <dd className="whitespace-pre-wrap text-muted">{safety.veils}</dd>
                  </div>
                )}
              </dl>
            ) : (
              <p className="text-sm text-muted">
                Acordad el tono y los temas que no queréis en la mesa.{" "}
                <Link href={`/campaigns/${id}/edit#sec-safety`} className="font-semibold text-muted hover:text-fg hover:underline">Añadir</Link>
              </p>
            )}
          </section>
        )}

        {/* «Abandonar campaña» está en el menú «⋯» de la cabecera y en Participantes (CAMP-02) */}
      </aside>
    </div>
  );
}
