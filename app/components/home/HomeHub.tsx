import Link from "next/link";
import { ArrowRight, CircleCheck, Plus, Swords, UserPlus } from "lucide-react";
import CampaignCard from "@/app/components/campaigns/CampaignCard";
import CampaignInvites from "@/app/components/campaigns/CampaignInvites";
import JoinByCode from "@/app/components/campaigns/JoinByCode";
import NextSessionCard from "@/app/components/campaigns/NextSessionCard";
import SessionDate from "@/app/components/campaigns/SessionDate";
import CharacterCard from "@/app/components/characters/CharacterCard";
import DraftCard from "@/app/components/characters/DraftCard";
import NewCharacterDialog from "@/app/components/characters/creator/NewCharacterDialog";
import FeatureCards, { type Feature } from "@/app/components/home/FeatureCards";
import HomeNews from "@/app/components/home/HomeNews";
import HubHero from "@/app/components/home/HubHero";
import { HOME_IMAGES } from "@/app/components/home/homeImages";
import PlatformUpdates from "@/app/components/home/PlatformUpdates";
import SystemsGrid from "@/app/components/layout/SystemsGrid";
import Avatar from "@/app/components/ui/Avatar";
import { glassButton, secondaryButton } from "@/app/components/ui/formStyles";
import { homeActivity, type HomeData } from "@/lib/shared/home";
import type { NewsCardData } from "@/lib/shared/news";
import { RSVP_LABELS } from "@/lib/shared/campaignSession";
import { system as rpgSystems } from "@/lib/utils/systems";

type Home = HomeData;

const h2 = "font-heading text-lg font-bold text-fg";
const h3 = "font-heading text-base font-bold text-fg";
// Enlaces de «Ver todas», «Abrir»…: subrayado y flecha al pasar o enfocar (el contorno de foco es el global)
const moreLink =
  "group/more inline-flex min-h-10 items-center gap-1 rounded-md text-sm font-semibold text-muted underline-offset-4 transition-colors hover:text-fg hover:underline focus-visible:text-fg focus-visible:underline";
const moreArrow = "transition-transform group-hover/more:translate-x-0.5 group-focus-visible/more:translate-x-0.5 motion-reduce:transition-none";
const grid = "grid grid-cols-[repeat(auto-fill,minmax(min(320px,100%),1fr))] gap-5";

/* Inicio con sesión: un tablero para llegar a la mesa, con el lenguaje visual de la portada pública. Arriba, la portada
   panorámica con el saludo y el recordatorio de la próxima sesión; montadas sobre ella, tres tarjetas ilustradas (tus
   personajes, tus borradores y tus campañas) con su recuento. Después, la tarjeta de la sesión con «¿Asistirás?», lo
   último que has tocado y tus campañas; al lado, «Tu actividad». Al final, las noticias oficiales. Un usuario nuevo ve
   en lugar de las tarjetas los tres primeros pasos y el catálogo de sistemas. */
export default function HomeHub({
  user,
  home,
  news = [],
}: {
  user: { id: string; displayName: string };
  home: Home;
  /** Noticias oficiales publicadas (el carrusel no sale si no hay ninguna). */
  news?: NewsCardData[];
}) {
  const systems = rpgSystems.map((s) => ({ id: s.id, name: s.name, creator: s.creator }));
  const newCharacter = <NewCharacterDialog systems={systems} campaigns={home.newCharacter.campaigns} books={home.newCharacter.books} />;
  const { totals } = home;
  const isNew = totals.characters === 0 && totals.drafts === 0 && totals.campaigns === 0 && home.invites.length === 0;

  return (
    <>
      <HubHero
        name={user.displayName}
        session={home.featuredSession}
        welcome={isNew}
        actions={
          <>
            {newCharacter}
            <Link href="/campaigns/new" className={`${glassButton} px-4 py-2 text-sm`}>
              <Plus size={16} aria-hidden="true" /> Crear campaña
            </Link>
          </>
        }
      />
      {!isNew && <FeatureCards items={hubFeatures(home)} label="Tus secciones" />}

      <div className="mx-auto max-w-320 px-5 pb-8 pt-10 sm:pb-10 sm:pt-12">
        {isNew ? (
          <FirstSteps newCharacter={newCharacter} />
        ) : (
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="min-w-0 space-y-10">
              {home.invites.length > 0 && (
                <div id="home-invites" className="scroll-mt-6">
                  <CampaignInvites invites={home.invites} />
                </div>
              )}
              <Sessions home={home} userId={user.id} />
              <Recent home={home} />
              <Campaigns home={home} />
            </div>
            <Activity home={home} />
          </div>
        )}
      </div>
      <PlatformUpdates items={news} />
    </>
  );
}

/* Las tres tarjetas ilustradas del tablero: tus personajes, la comunidad y tus campañas, cada una con su recuento y
   su enlace. Mismo lenguaje que las de la portada pública, pero con tus datos. */
function hubFeatures(home: Home): Feature[] {
  const { totals } = home;
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  return [
    {
      area: "Personajes",
      stat: n(totals.activeCharacters, "activo", "activos"),
      text: "Abre su ficha, sube de nivel o prepara la próxima partida.",
      cta: "Ver mis personajes",
      href: "/characters",
      art: HOME_IMAGES.hubCards.characters,
    },
    {
      area: "Comunidad",
      stat: home.friendRequests
        ? n(home.friendRequests, "solicitud de amistad", "solicitudes de amistad")
        : home.messages.unread
          ? n(home.messages.unread, "mensaje sin leer", "mensajes sin leer")
          : "Al día",
      text: "Tus amigos, tus mensajes y tu perfil.",
      cta: "Ir a Social",
      href: "/social",
      art: HOME_IMAGES.hubCards.community,
    },
    {
      area: "Campañas",
      stat: totals.campaigns ? (totals.dmCampaigns ? `${totals.campaigns} · diriges ${totals.dmCampaigns}` : `${totals.campaigns}`) : "Ninguna",
      text: totals.campaigns
        ? "Sesiones, grupo, diario y foro de cada campaña."
        : "Crea una campaña o únete con el código de tu DM.",
      cta: totals.campaigns ? "Ver mis campañas" : "Crear campaña",
      href: totals.campaigns ? "/campaigns" : "/campaigns/new",
      art: HOME_IMAGES.hubCards.campaigns,
    },
  ];
}

function Sessions({ home, userId }: { home: Home; userId: string }) {
  const s = home.featuredSession;
  // Sin sesión fijada no hay tarjeta: el aviso (y a qué campaña ir para fijarla) está en la portada
  if (!s) return null;

  return (
    <div id="home-session-card" className="scroll-mt-6 space-y-3">
      <NextSessionCard
        campaignId={s.campaignId}
        campaign={{ id: s.campaignId, name: s.campaignName }}
        session={{ at: s.at, place: s.place, note: s.note, rsvp: s.rsvp }}
        isDm={s.isDm}
        dmId={s.dmId}
        userId={userId}
        people={s.people}
        hadSession={false}
      />
      {home.otherSessions.length > 0 && (
        <section aria-labelledby="home-more-sessions" className="px-1">
          <h3 id="home-more-sessions" className="mb-1 text-sm font-semibold text-fg">Después</h3>
          <ul className="divide-y divide-line">
            {home.otherSessions.map((o) => (
              <li key={o.campaignId}>
                <Link href={`/campaigns/${o.campaignId}`} className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-0.5 py-2 text-sm hover:text-fg">
                  <span className="font-semibold text-fg first-letter:uppercase"><SessionDate iso={o.at} /></span>
                  <span className="min-w-0 flex-1 truncate text-muted">{o.campaignName}</span>
                  {/* Al DM no se le pregunta si asiste: la sesión la convoca él */}
                  {o.isDm ? (
                    <span className="text-muted">La diriges</span>
                  ) : (
                    <span className={o.mine ? "text-muted" : "font-semibold text-brand-soft"}>
                      {o.mine ? `Respondiste: ${RSVP_LABELS[o.mine]}` : "Sin responder"}
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

// «2 de 8 · Ver todos»: deja claro que solo salen algunos
function Shown({ shown, total, href, label }: { shown: number; total: number; href: string; label: string }) {
  if (total <= shown) return null;
  return (
    <span className="flex items-baseline gap-2 text-sm text-muted">
      <span>{shown} de {total}</span>
      <span aria-hidden="true">·</span>
      <Link href={href} className={moreLink} aria-label={label}>
        Ver todos <ArrowRight size={14} aria-hidden="true" className={moreArrow} />
      </Link>
    </span>
  );
}

function Recent({ home }: { home: Home }) {
  const { characters, drafts } = home.recent;
  return (
    <section aria-labelledby="home-recent">
      <h2 id="home-recent" className={`${h2} mb-3`}>Continúa donde lo dejaste</h2>
      {characters.length === 0 && drafts.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-5 text-sm text-muted">
          Aún no tienes personajes activos. Crea uno con «Crear personaje»: si lo dejas a medias, lo guardamos como borrador y lo verás aquí.
        </p>
      ) : (
        <div className="space-y-6">
          {characters.length > 0 && (
            <section aria-labelledby="home-recent-characters">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 id="home-recent-characters" className={h3}>Personajes recientes</h3>
                <Shown shown={characters.length} total={home.totals.activeCharacters} href="/characters" label="Ver todos tus personajes" />
              </div>
              <div className={grid}>
                {characters.map((c, i) => (
                  <CharacterCard key={c.id} character={c} index={i} headingLevel={3} />
                ))}
              </div>
            </section>
          )}
          {drafts.length > 0 && (
            <section aria-labelledby="home-recent-drafts">
              <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-3">
                <h3 id="home-recent-drafts" className={h3}>Borradores recientes</h3>
                <Shown shown={drafts.length} total={home.totals.drafts} href="/characters#drafts-title" label="Ver todos tus borradores" />
              </div>
              <div className={grid}>
                {drafts.map((d) => (
                  <DraftCard key={d.id} draft={d} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </section>
  );
}

function Campaigns({ home }: { home: Home }) {
  return (
    <section aria-labelledby="home-campaigns">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="home-campaigns" className={h2}>Tus campañas</h2>
        {home.campaigns.length > 0 && (
          <span className="flex items-baseline gap-2 text-sm text-muted">
            {home.totals.campaigns > home.campaigns.length && (
              <>
                <span>{home.campaigns.length} de {home.totals.campaigns}</span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <Link href="/campaigns" className={moreLink} aria-label="Ver todas tus campañas">
              Ver todas <ArrowRight size={14} aria-hidden="true" className={moreArrow} />
            </Link>
          </span>
        )}
      </div>
      {home.campaigns.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-5">
          <p className="text-sm text-muted">
            No estás en ninguna campaña activa. Crea una para dirigir o pide a tu DM el enlace o el código de invitación.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <Link href="/campaigns/new" className={`${secondaryButton} px-4 py-2 text-sm`}>
              <Plus size={16} aria-hidden="true" /> Crear campaña
            </Link>
            <JoinByCode />
          </div>
        </div>
      ) : (
        // Todas las tarjetas a la misma altura (auto-rows-fr), con el pie alineado abajo
        <div className={`${grid} auto-rows-fr`}>
          {home.campaigns.map((c, i) => (
            <CampaignCard key={c.id} campaign={c} owner={home.owners[c.id] ?? null} index={i} headingLevel={3} variant="home" />
          ))}
        </div>
      )}
    </section>
  );
}

/* Columna lateral, «Tu actividad»: solo lo que espera algo de ti (invitaciones, solicitudes de amistad, mensajes y avisos
   sin leer), sacado de tus datos. Sin nada de eso, «Todo al día». Sin paneles: bloques separados por una línea, como el
   resumen de la campaña. */
function Activity({ home }: { home: Home }) {
  const { invites, messages, friendRequests } = home;
  const { news, empty } = homeActivity(home);
  const row = "flex min-h-11 items-center gap-2 rounded-md px-2 py-2 text-sm font-semibold text-fg transition-colors hover:bg-panel";
  return (
    <aside aria-labelledby="home-activity" className="min-w-0 border-t border-line pt-6 lg:sticky lg:top-6 lg:self-start lg:border-t-0 lg:pt-0">
      <h2 id="home-activity" className={`${h2} mb-3`}>Tu actividad</h2>
      {empty ? (
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <p className="flex items-center gap-2 text-sm font-semibold text-fg">
            <CircleCheck size={16} className="text-muted" aria-hidden="true" /> Todo al día
          </p>
          <Link href="/notifications" className={moreLink}>Avisos anteriores</Link>
        </div>
      ) : (
        <div className="space-y-6">
          {(invites.length > 0 || friendRequests > 0) && (
            <ul className="-mx-2 space-y-0.5">
              {invites.length > 0 && (
                <li>
                  <a href="#home-invites" className={row}>
                    <Swords size={16} className="text-brand-soft" aria-hidden="true" />
                    {invites.length === 1 ? "1 invitación a una campaña" : `${invites.length} invitaciones a campañas`}
                  </a>
                </li>
              )}
              {friendRequests > 0 && (
                <li>
                  <Link href="/social?tab=solicitudes" className={row}>
                    <UserPlus size={16} className="text-brand-soft" aria-hidden="true" />
                    {friendRequests === 1 ? "1 solicitud de amistad" : `${friendRequests} solicitudes de amistad`}
                  </Link>
                </li>
              )}
            </ul>
          )}

          {messages.conversations.length > 0 && (
            <section aria-labelledby="home-messages">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h3 id="home-messages" className={h3}>Mensajes sin leer</h3>
                <Link href="/messages" className={moreLink}>Abrir</Link>
              </div>
              <ul className="-mx-2 space-y-0.5">
                {messages.conversations.map((c) => (
                  <li key={c.pair}>
                    <Link href={`/messages/${c.username}`} className="flex min-h-11 items-center gap-3 rounded-md px-2 py-2 transition-colors hover:bg-panel">
                      <Avatar url={c.avatarUrl} size={28} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-fg">{c.displayName}</span>
                        <span className="block truncate text-meta text-muted">{c.mine ? "Tú: " : ""}{c.preview}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-brand px-1.5 text-xs font-bold text-white">
                        {c.unread}<span className="sr-only"> sin leer</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {news.length > 0 && (
            <section aria-labelledby="home-news">
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <h3 id="home-news" className={h3}>Novedades</h3>
                <Link href="/notifications" className={moreLink}>Ver todas</Link>
              </div>
              <HomeNews items={news} />
            </section>
          )}
        </div>
      )}
    </aside>
  );
}

// Usuario nuevo: tres pasos con su acción y, debajo, el catálogo para curiosear
function FirstSteps({ newCharacter }: { newCharacter: React.ReactNode }) {
  const step = "flex flex-col gap-3 rounded-xl border border-line bg-panel p-5 sm:p-6";
  const num = "flex size-7 shrink-0 items-center justify-center rounded-full border border-line-strong font-heading text-sm font-bold text-fg";
  return (
    <>
      <section aria-labelledby="home-steps">
        <h2 id="home-steps" className="sr-only">Primeros pasos</h2>
        <ol className="grid gap-5 md:grid-cols-3">
          <li className={step}>
            <span className={num} aria-hidden="true">1</span>
            <h3 className="font-heading text-lg font-bold text-fg">Crea tu personaje</h3>
            <p className="text-sm text-muted">El creador te guía paso a paso con las reglas de D&D 5.5. Si lo dejas a medias, se guarda como borrador.</p>
            <div className="mt-auto pt-2">{newCharacter}</div>
          </li>
          <li className={step}>
            <span className={num} aria-hidden="true">2</span>
            <h3 className="font-heading text-lg font-bold text-fg">Únete a una mesa</h3>
            <p className="text-sm text-muted">Pega el código o el enlace que te pase tu DM, o crea tu propia campaña para dirigirla.</p>
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-2">
              <JoinByCode />
              <Link href="/campaigns/new" className="inline-flex min-h-10 items-center text-sm font-semibold text-muted hover:text-fg hover:underline">
                Crear campaña
              </Link>
            </div>
          </li>
          <li className={step}>
            <span className={num} aria-hidden="true">3</span>
            <h3 className="font-heading text-lg font-bold text-fg">Busca a tu grupo</h3>
            <p className="text-sm text-muted">Añade a tus amigos para invitarlos a tus campañas y escribiros mensajes.</p>
            <div className="mt-auto pt-2">
              <Link href="/social" className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-muted hover:text-fg hover:underline">
                Ir a Social <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </div>
          </li>
        </ol>
      </section>
      <div className="mt-12">
        <SystemsGrid />
      </div>
    </>
  );
}
