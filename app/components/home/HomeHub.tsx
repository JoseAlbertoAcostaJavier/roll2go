import Link from "next/link";
import { ArrowRight, CalendarCheck, CalendarClock, Plus, UserCheck, UserPlus } from "lucide-react";
import CampaignInvites from "@/app/components/campaigns/CampaignInvites";
import JoinByCode from "@/app/components/campaigns/JoinByCode";
import NextSessionCard from "@/app/components/campaigns/NextSessionCard";
import SessionDate from "@/app/components/campaigns/SessionDate";
import NewCharacterDialog from "@/app/components/characters/creator/NewCharacterDialog";
import FeatureCards, { type Feature } from "@/app/components/home/FeatureCards";
import HubHero from "@/app/components/home/HubHero";
import { HOME_IMAGES } from "@/app/components/home/homeImages";
import PlatformUpdates from "@/app/components/home/PlatformUpdates";
import ScheduleSessionPicker from "@/app/components/home/ScheduleSessionPicker";
import SystemsGrid from "@/app/components/layout/SystemsGrid";
import { glassButton, secondaryButton } from "@/app/components/ui/formStyles";
import type { HomeData } from "@/lib/shared/home";
import type { NewsCardData } from "@/lib/shared/news";
import { RSVP_LABELS } from "@/lib/shared/campaignSession";
import { system as rpgSystems, systemById } from "@/lib/utils/systems";

type Home = HomeData;

const h2 = "font-heading text-lg font-bold text-fg";
// Enlaces de «Ver campaña», «Abrir»…: subrayado y flecha al pasar o enfocar (el contorno de foco es el global)
const moreLink =
  "group/more inline-flex min-h-10 items-center gap-1 rounded-md text-sm font-semibold text-muted underline-offset-4 transition-colors hover:text-fg hover:underline focus-visible:text-fg focus-visible:underline";
const moreArrow = "transition-transform group-hover/more:translate-x-0.5 group-focus-visible/more:translate-x-0.5 motion-reduce:transition-none";

/* Inicio con sesión: entrar, llegar a tus herramientas, preparar la próxima partida y ver las novedades. Arriba, la
   portada panorámica con el saludo y las dos acciones de crear; montadas sobre ella, tres tarjetas ilustradas (tus
   personajes, tus borradores y tus campañas) con su recuento: son el acceso a esas páginas, así que su contenido no se
   repite aquí. Después, «Tu próxima sesión» a todo el ancho (o un aviso compacto si no hay ninguna fijada), «Pendiente
   de ti» solo cuando algo espera tu respuesta, y las noticias oficiales. Un usuario nuevo ve en lugar de las tarjetas
   los tres primeros pasos y el catálogo de sistemas. */
export default function HomeHub({
  user,
  home,
  news = [],
}: {
  user: { id: string; displayName: string };
  home: Home;
  /** Noticias oficiales publicadas (la sección no sale si no hay ninguna). */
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

      {isNew ? (
        <div className="mx-auto max-w-app px-5 pb-8 pt-10 sm:pb-10 sm:pt-12">
          <FirstSteps newCharacter={newCharacter} />
        </div>
      ) : (
        <>
          <NextSession home={home} userId={user.id} />
          <Pending home={home} />
        </>
      )}
      <PlatformUpdates items={news} />
    </>
  );
}

/* Las tres tarjetas ilustradas del tablero: tus personajes, tus borradores y tus campañas, cada una con su recuento y
   su enlace. Mismo lenguaje que las de la portada pública, pero con tus datos. Borradores lleva directamente al último
   que tocaste (lo útil es retomarlo), sin listarlos aquí. */
function hubFeatures(home: Home): Feature[] {
  const { totals } = home;
  const n = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;
  const lastDraft = home.recent.drafts[0] ?? null;
  const campaignStat = !totals.campaigns
    ? "Ninguna"
    : totals.dmCampaigns === totals.campaigns
      ? `${n(totals.campaigns, "campaña", "campañas")} que diriges`
      : totals.dmCampaigns
        ? `${n(totals.campaigns, "campaña", "campañas")} · diriges ${totals.dmCampaigns}`
        : n(totals.campaigns, "campaña", "campañas");
  return [
    {
      area: "Personajes",
      stat: n(totals.activeCharacters, "personaje activo", "personajes activos") + (totals.drafts ? ` · ${n(totals.drafts, "borrador", "borradores")}` : ""),
      // Los borradores viven aquí: su tarjeta propia reutilizaba la ilustración de Comunidad (auditoría UI/UX 30-11, G-10)
      text: lastDraft
        ? `Abre una ficha o sigue con ${lastDraft.name || "tu último borrador"} donde lo dejaste.`
        : "Abre su ficha, sube de nivel o prepara la próxima partida.",
      cta: "Ver mis personajes",
      href: "/characters",
      art: HOME_IMAGES.hubCards.characters,
    },
    {
      area: "Campañas",
      stat: campaignStat,
      text: totals.campaigns
        ? "Sesiones, grupo, diario y foro de cada campaña."
        : "Crea una campaña o únete con el código de tu DM.",
      cta: totals.campaigns ? "Ver mis campañas" : "Crear campaña",
      href: totals.campaigns ? "/campaigns" : "/campaigns/new",
      art: HOME_IMAGES.hubCards.campaigns,
    },
    {
      area: "Comunidad",
      stat: home.friendRequests
        ? n(home.friendRequests, "solicitud de amistad", "solicitudes de amistad")
        : home.messages.unread
          ? n(home.messages.unread, "mensaje sin leer", "mensajes sin leer")
          : "Tu círculo de juego",
      text: "Amigos, mensajes y quién busca grupo.",
      cta: "Ir a Social",
      href: "/social",
      art: HOME_IMAGES.hubCards.social,
    },
  ];
}

/* «Tu próxima sesión»: bloque editorial a todo el ancho, con el mismo tratamiento que «De la primera ficha…» de la
   portada pública. A la izquierda, la campaña (con su portada fundida al fondo) y las demás sesiones; a la derecha, la
   tarjeta de la sesión: fecha, lugar, asistencia y, según tu papel, «¿Asistirás?» o «Gestionar sesión».
   Sin sesión fijada, un aviso compacto con la acción que puedes hacer tú: fijarla si diriges alguna campaña o ir a tus
   campañas si solo juegas (nunca un botón que requiera ser DM). */
function NextSession({ home, userId }: { home: Home; userId: string }) {
  const s = home.featuredSession;
  if (!s) return <NoSession home={home} />;

  const card = home.campaigns.find((c) => c.id === s.campaignId);
  const cover = card?.imageId ? `/api/images/${card.imageId}` : card ? (systemById(card.systemId)?.image ?? null) : null;

  return (
    <section aria-labelledby="home-session" className="relative isolate mt-14 overflow-hidden bg-[#22292c] sm:mt-16">
      {cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={cover}
          alt=""
          aria-hidden="true"
          className="absolute inset-y-0 left-0 -z-10 h-full w-full object-cover opacity-30 [mask-image:linear-gradient(90deg,#000_10%,transparent_70%)] lg:w-3/5"
        />
      )}
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-[#22292c]/30 to-[#22292c]" />
      <div className="mx-auto grid max-w-app items-start gap-8 px-5 py-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14 lg:py-16">
        <div className="[text-shadow:0_1px_12px_rgb(0_0_0/0.45)]">
          <p className="flex items-center gap-2 text-meta font-bold uppercase tracking-[0.16em] text-brand-soft">
            <CalendarClock size={15} aria-hidden="true" /> Tu próxima sesión
          </p>
          <h2 id="home-session" className="mt-3 max-w-[18ch] font-heading text-[clamp(1.9rem,3.6vw,2.75rem)] font-extrabold leading-tight text-fg wrap-anywhere">
            {s.campaignName}
          </h2>
          <p className="mt-3 max-w-[44ch] text-fg/85">
            {s.isDm ? "La diriges tú: revisa quién viene y prepara la partida." : "Confirma si vas y revisa quién más se apunta."}
          </p>
          <Link href={`/campaigns/${s.campaignId}`} className={`${moreLink} mt-3 text-fg/85`}>
            Ver campaña <ArrowRight size={14} aria-hidden="true" className={moreArrow} />
          </Link>

          {home.otherSessions.length > 0 && (
            <section aria-labelledby="home-more-sessions" className="mt-8 max-w-md">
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

        <div id="home-session-card" className="min-w-0 scroll-mt-6">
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
        </div>
      </div>
    </section>
  );
}

function NoSession({ home }: { home: Home }) {
  const directed = home.directedCampaigns.length > 0;
  return (
    <section aria-labelledby="home-session" className="mx-auto mt-14 max-w-app px-5 sm:mt-16">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-xl border border-line bg-panel p-5 sm:p-6">
        <span className="grid size-11 shrink-0 place-items-center rounded-full border border-line-strong text-muted" aria-hidden="true">
          <CalendarClock size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="home-session" className={h2}>Todavía no hay sesiones programadas</h2>
          <p className="mt-0.5 text-sm text-muted">
            {directed
              ? home.directedCampaigns.length > 1
                ? "Elige en qué campaña fijar la próxima partida y tu grupo podrá confirmar si asiste."
                : "Fija la próxima partida y tu grupo podrá confirmar si asiste."
              : home.totals.campaigns
                ? "Cuando tu DM fije la próxima partida, la verás aquí."
                : "Crea una campaña para dirigir o únete a una con el código de tu DM."}
          </p>
        </div>
        {directed ? (
          <ScheduleSessionPicker campaigns={home.directedCampaigns} />
        ) : home.totals.campaigns ? (
          <Link href="/campaigns" className={`${secondaryButton} px-4 py-2 text-sm`}>
            Ver mis campañas
          </Link>
        ) : (
          <JoinByCode />
        )}
      </div>
    </section>
  );
}

/* «Pendiente de ti»: solo lo que espera una respuesta tuya (invitaciones a campañas, personajes por aprobar en las
   campañas que diriges, asistencias sin confirmar y solicitudes de amistad). Sin nada de eso, la sección no aparece:
   los avisos corrientes viven en la campana. */
function Pending({ home }: { home: Home }) {
  const rsvps = [home.featuredSession, ...home.otherSessions].filter(
    (s): s is NonNullable<typeof s> => !!s && !s.isDm && !s.mine,
  );
  const rows: { key: string; href: string; icon: React.ReactNode; text: string }[] = [
    ...home.pendingApprovals.map((p) => ({
      key: `approve-${p.campaignId}`,
      href: `/campaigns/${p.campaignId}`,
      icon: <UserCheck size={16} aria-hidden="true" />,
      text: `${p.count === 1 ? "1 personaje espera" : `${p.count} personajes esperan`} tu aprobación en ${p.campaignName}`,
    })),
    ...rsvps.map((s) => ({
      key: `rsvp-${s.campaignId}`,
      href: s === home.featuredSession ? "#home-session-card" : `/campaigns/${s.campaignId}`,
      icon: <CalendarCheck size={16} aria-hidden="true" />,
      text: `Confirma tu asistencia a la sesión de ${s.campaignName}`,
    })),
    ...(home.friendRequests
      ? [{
          key: "friends",
          href: "/social?tab=solicitudes",
          icon: <UserPlus size={16} aria-hidden="true" />,
          text: home.friendRequests === 1 ? "1 solicitud de amistad" : `${home.friendRequests} solicitudes de amistad`,
        }]
      : []),
  ];
  if (!rows.length && !home.invites.length) return null;

  const row = "flex min-h-12 items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold text-fg transition-colors hover:bg-panel-raised";
  return (
    <section aria-labelledby="home-pending" className="mx-auto mt-12 max-w-app px-5">
      <h2 id="home-pending" className="font-heading text-2xl font-bold sm:text-3xl">Pendiente de ti</h2>
      <div className="mt-4 grid gap-5 lg:grid-cols-2">
        {home.invites.length > 0 && (
          <div id="home-invites" className="min-w-0 scroll-mt-6">
            <CampaignInvites invites={home.invites} />
          </div>
        )}
        {rows.length > 0 && (
          <ul className="min-w-0 space-y-1 self-start rounded-xl border border-line bg-panel p-2">
            {rows.map((r) => (
              <li key={r.key}>
                <Link href={r.href} className={row}>
                  <span className="text-brand-soft">{r.icon}</span>
                  <span className="min-w-0 flex-1">{r.text}</span>
                  <ArrowRight size={14} aria-hidden="true" className="shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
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
