import type { ReactNode } from "react";
import Link from "next/link";
import HeroSlideshow from "@/app/components/home/HeroSlideshow";
import { HOME_IMAGES } from "@/app/components/home/homeImages";
import { CalendarClock, MapPin } from "lucide-react";
import SessionDate from "@/app/components/campaigns/SessionDate";
import { RSVP_LABELS } from "@/lib/shared/campaignSession";
import type { UpcomingSession } from "@/lib/shared/home";

/* Portada del Inicio con sesión: la misma composición que la pública (ilustraciones rotatorias a toda la portada, velo
   diagonal y remate de piedra), más baja, con el saludo, el recordatorio de la próxima sesión (solo si hay una fijada) y
   las dos acciones de crear. Todo en blanco salvo «Crear personaje», la única acción en rojo. */
export default function HubHero({
  name,
  session,
  welcome,
  actions,
}: {
  name: string;
  /** La sesión más cercana de tus campañas, si hay alguna fijada. */
  session: UpcomingSession | null;
  /** Usuario nuevo (sin personajes ni campañas): una frase de bienvenida bajo el saludo. */
  welcome: boolean;
  actions: ReactNode;
}) {
  return (
    <section aria-labelledby="hub-title" className="relative isolate overflow-hidden">
      <HeroSlideshow slides={HOME_IMAGES.hubHero} className="absolute inset-0 -z-10" />

      <div className="mx-auto flex max-w-320 flex-col justify-center px-5 [text-shadow:0_1px_12px_rgb(0_0_0/0.45)] pb-22 pt-14 sm:min-h-[30rem] sm:pb-28 sm:pt-12">
        <p className="text-meta font-bold uppercase tracking-[0.16em] text-fg">Tu mesa de rol</p>
        <h1 id="hub-title" className="mt-3 max-w-[18ch] font-heading text-[clamp(2.5rem,5.4vw,4.25rem)] font-extrabold leading-[1.04] text-fg wrap-anywhere">
          Hola, {name}
        </h1>

        {session ? (
          <div className="mt-5 max-w-xl rounded-xl border border-line-strong bg-surface/85 p-4 sm:p-5">
            <p className="flex items-center gap-2 text-meta font-bold uppercase tracking-[0.12em] text-fg/80">
              <CalendarClock size={15} aria-hidden="true" /> Próxima sesión
            </p>
            <p className="mt-1 font-heading text-xl font-bold text-fg first-letter:uppercase sm:text-2xl">
              <SessionDate iso={session.at} long />
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-fg/80">
              <Link href={`/campaigns/${session.campaignId}`} className="font-semibold text-fg underline-offset-4 hover:underline">
                {session.campaignName}
              </Link>
              {session.place && (
                <span className="inline-flex items-center gap-1">
                  <MapPin size={14} aria-hidden="true" /> {session.place}
                </span>
              )}
              {session.isDm ? (
                <span>La diriges tú</span>
              ) : session.mine ? (
                <span>Respondiste: {RSVP_LABELS[session.mine]}</span>
              ) : (
                <a href="#home-session-card" className="font-semibold text-fg underline underline-offset-4 hover:decoration-2">
                  ¿Asistirás? Responde
                </a>
              )}
            </p>
          </div>
        ) : welcome ? (
          <p className="mt-4 max-w-xl text-fg/85">Te ayudamos a preparar tu primera partida.</p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-3">{actions}</div>
      </div>
    </section>
  );
}
