import type { Metadata } from "next";
import Link from "next/link";
import { CalendarClock, ChevronLeft, ScrollText, Settings, Table2, Users } from "lucide-react";
import SessionDate from "@/app/components/campaigns/SessionDate";
import CampaignTabs from "@/app/components/campaigns/CampaignTabs";
import { AssistantContextScope } from "@/app/components/assistant/AssistantProvider";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";
import { getCampaignAccess } from "@/lib/server/campaigns/campaignAccess";
import { campaignHeader } from "@/lib/server/campaigns/queries";
import { system as rpgSystems } from "@/lib/utils/systems";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { campaign } = await getCampaignAccess(id);
  return { title: campaign.name };
}

/* Cabecera y pestañas compartidas por todas las secciones de la campaña.
   El layout no se vuelve a ejecutar al cambiar de pestaña, así que cada página comprueba el acceso por su cuenta.
   Las acciones de la cabecera son secundarias: el rojo queda para la acción principal de cada pestaña. */
export default async function CampaignLayout({
  children,
  params,
}: Props & { children: React.ReactNode }) {
  const { id } = await params;
  const { session, campaign, isDm } = await getCampaignAccess(id);
  const systemName = rpgSystems.find((s) => s.id === campaign.systemId)?.name ?? campaign.systemId;
  const header = await campaignHeader(campaign, session.id, isDm);
  const players = Math.max(0, (campaign.members?.length ?? 1) - 1);
  const nextAt = header.nextSessionAt;

  return (
    <div className="mx-auto max-w-280 px-5 py-8">
      {/* Asistente en modo campaña: el rol que se muestra es el de la sesión; el servidor lo vuelve a decidir */}
      <AssistantContextScope
        scope={{ mode: "campaign", campaignId: id, systemId: campaign.systemId, title: campaign.name, role: isDm ? "dm" : "player" }}
      />
      <Link href="/campaigns" className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm text-muted hover:text-fg">
        <ChevronLeft size={16} aria-hidden="true" /> Mis campañas
      </Link>

      <header className="relative mb-6">
        {/* El banner se funde con la mesa (máscara de degradado, el gesto de la marca), pero se deja ver: es la
            presentación de la campaña, no un fondo. El título queda sobre su parte baja. */}
        {campaign.imageId && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/images/${campaign.imageId}`}
            alt=""
            className="pointer-events-none absolute inset-x-0 -top-2 h-48 w-full rounded-xl object-cover opacity-75 [mask-image:linear-gradient(to_bottom,black_45%,transparent)] sm:h-56"
          />
        )}
        <div className={`relative flex flex-wrap items-end justify-between gap-4 ${campaign.imageId ? "pt-28 sm:pt-36" : ""}`}>
          <div className="flex min-w-0 items-center gap-4">
            {campaign.logoId && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={`/api/images/${campaign.logoId}`} alt="" className="h-16 w-16 shrink-0 rounded-lg border border-line object-cover" />
            )}
            <div className="min-w-0">
              <h1 className="font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere">{campaign.name}</h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                <span>{systemName}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <Users size={14} aria-hidden="true" /> {players} {players === 1 ? "jugador" : "jugadores"}
                </span>
                {isDm && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Diriges tú</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                {nextAt ? (
                  <span className="inline-flex items-center gap-1 text-fg">
                    <CalendarClock size={14} className="text-brand-soft" aria-hidden="true" /> <SessionDate iso={nextAt} />
                  </span>
                ) : (
                  <span>Sin próxima sesión</span>
                )}
                {campaign.status === "inactive" && (
                  <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-semibold text-fg">Inactiva</span>
                )}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {header.myCharacter && (
              <Link href={`/characters/${header.myCharacter.id}`} className={`${secondaryButtonSm} min-h-10`}>
                <ScrollText size={16} aria-hidden="true" />
                <span>Mi ficha <span className="font-normal text-muted">· {header.myCharacter.name}</span></span>
              </Link>
            )}
            {/* Acción propia de cada rol: el jugador va a su ficha, el DM a la tabla de todo el grupo */}
            {isDm && header.characters > 0 && (
              <Link href={`/campaigns/${id}/characters`} className={`${secondaryButtonSm} min-h-10`}>
                <Table2 size={16} aria-hidden="true" /> Pantalla del DM
              </Link>
            )}
            {isDm && (
              <Link href={`/campaigns/${id}/edit`} className={`${secondaryButtonSm} min-h-10`}>
                <Settings size={14} aria-hidden="true" /> Ajustes
              </Link>
            )}
          </div>
        </div>
      </header>

      <CampaignTabs base={`/campaigns/${id}`} counts={{ characters: header.characters, pending: header.pending }} />
      <div className="pt-6 sm:pt-8">{children}</div>
    </div>
  );
}
