import Link from "next/link";
import { User as UserIcon } from "lucide-react";
import { STATUS, StatusIcon, type CharacterStatus } from "@/app/components/characters/sheet/StatusBadge";
import { CharacterMenu, ReviewButtons } from "@/app/components/campaigns/CharacterActions";

export type CampaignCharacterData = {
  id: string;
  name: string;
  portraitUrl: string | null;
  summary: string; // «Especie Clase N» o, con multiclase, «Especie Clase N / Clase M»
  status: CharacterStatus;
  pending: boolean;
  owner: { username: string; displayName: string } | null; // null: cuenta borrada
  isOwn: boolean; // es de quien mira
};

/* Tarjeta de un personaje en la sección Personajes de la campaña (spec §8.1). Toda la tarjeta abre la ficha (enlace
   estirado del nombre); el menú ⋮ y los botones de revisión quedan por encima. Una solicitud pendiente sale atenuada
   para su dueño y con Aceptar/Denegar para el DM (el resto de miembros ni la recibe). */
export default function CampaignCharacterCard({ character: c, campaignId, isDm }: {
  character: CampaignCharacterData;
  campaignId: string;
  isDm: boolean;
}) {
  const s = STATUS[c.status] ?? STATUS.active;
  const dimmed = c.pending && !isDm;

  return (
    <li className={`relative flex items-start gap-3 rounded-xl border bg-surface p-4 transition-colors hover:border-line-strong has-[a:focus-visible]:border-brand-soft ${
      c.isOwn ? "border-line-strong" : "border-line"
    }`}>
      <div className={`shrink-0 ${dimmed ? "opacity-60 grayscale" : ""}`}>
        <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-panel text-muted">
          {c.portraitUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={c.portraitUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
          ) : (
            <UserIcon size={26} aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="min-w-0 flex-1">
        <div className={dimmed ? "opacity-60 grayscale" : ""}>
          <p className="truncate font-heading font-bold">
            <Link
              href={`/characters/${c.id}`}
              className="text-fg outline-none after:absolute after:inset-0 after:rounded-xl after:content-[''] hover:underline"
            >
              {c.name}
            </Link>
          </p>
          {c.summary && <p className="truncate text-sm text-muted">{c.summary}</p>}
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className="inline-flex items-center gap-1">
              <span className={`flex h-4 w-4 items-center justify-center rounded-full ${s.color}`}>
                <StatusIcon status={c.status} size={10} />
              </span>
              {s.label}
            </span>
            <span aria-hidden="true">·</span>
            {c.isOwn ? (
              <span className="font-semibold text-fg">Tu personaje</span>
            ) : c.owner ? (
              <span>{c.owner.displayName}</span>
            ) : (
              <span>Cuenta eliminada</span>
            )}
          </p>
        </div>
        {c.pending && (
          <p className="mt-1.5 text-xs font-semibold text-fg">
            {isDm ? "Quiere unirse a la campaña" : "Pendiente de que el DM lo acepte"}
          </p>
        )}
        {/* Debajo del texto y no a la derecha, para que el nombre quepa a 375 px */}
        {c.pending && isDm && (
          <div className="relative z-10 mt-2">
            <ReviewButtons campaignId={campaignId} characterId={c.id} name={c.name} />
          </div>
        )}
      </div>

      {/* Al DM, una solicitud pendiente solo le muestra Aceptar/Denegar (Denegar ya la saca de la campaña) */}
      {(isDm ? !c.pending : c.isOwn) && (
        <div className="relative z-10 -mr-2 -mt-2 shrink-0">
          <CharacterMenu campaignId={campaignId} characterId={c.id} name={c.name} isDm={isDm} isOwn={c.isOwn} pending={c.pending} />
        </div>
      )}
    </li>
  );
}
