"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CircleCheck, Pencil, Printer, User as UserIcon, X } from "lucide-react";
import DeleteLevel from "../levelup/DeleteLevel";
import StatusBadge, { type CharacterStatus } from "./StatusBadge";
import InspirationBox from "./InspirationBox";
import { fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import { xpForNextLevel } from "@/lib/rules/dnd2024/sheet/xp";
import { sheetBox } from "./statUi";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { sheetUiSrc } from "@/lib/utils/icons";
import type { ShowStat } from "./types";
import JoinCampaignDialog, { LeaveCampaignButton, type JoinableCampaign } from "./JoinCampaignDialog";
import { CharacterNoticeArea, CharacterNotices } from "@/app/components/campaigns/CharacterActions";

// Nivel total máximo (como MAX_LEVEL del servidor)
const MAX_LEVEL = 20;
const sideButton =
  "flex items-center justify-center gap-1 rounded-md border border-line-strong px-1 py-2 font-heading text-xs font-bold transition-colors print:hidden";
// Imprimir, editar y borrar nivel: 44 px en pantallas táctiles
const iconButton =
  "inline-flex items-center justify-center rounded-md p-1.5 text-muted transition-colors pointer-coarse:size-11 hover:bg-surface hover:text-fg focus-visible:outline-2 focus-visible:outline-brand-soft";

export type SheetHeaderProps = {
  id: string;
  name: string;
  /** «Él/Elle»; vacío si no los indica. */
  pronouns: string;
  portraitUrl: string | null;
  status: CharacterStatus;
  /** «Clase N / Clase M». */
  classes: string;
  /** «Especie (Legado)». */
  species: string;
  background: string;
  xp: number;
  level: number;
  /** Campaña del personaje; `pending` mientras el DM no acepte la solicitud, `isDm` si quien mira es su DM. */
  campaign: { id: string; name: string; pending: boolean; isDm: boolean } | null;
  isOwner: boolean;
  /** Para el dueño sin campaña: sus campañas activas del sistema del personaje, con su elegibilidad. */
  joinable: JoinableCampaign[];
  systemName: string;
  /** Aviso tras volver de una acción (`?saved=…`). */
  notice: string | null;
  backHref: string;
};

export default function SheetHeader(p: SheetHeaderProps & {
  initiative: number;
  proficiencyBonus: number;
  /** Inspiración heroica guardada. */
  inspiration: boolean;
  show: ShowStat;
}) {
  const [notice, setNotice] = useState(p.notice);
  const next = xpForNextLevel(p.level);
  const identity = [p.classes, p.species, p.background].filter(Boolean).join(" · ");

  // Al imprimir (botón o Ctrl+P) se despliegan todos los rasgos plegados; al terminar se vuelven a plegar
  useEffect(() => {
    let closed: HTMLDetailsElement[] = [];
    const openAll = () => {
      closed = [...document.querySelectorAll<HTMLDetailsElement>("main details:not([open])")];
      closed.forEach((d) => (d.open = true));
    };
    const restore = () => {
      closed.forEach((d) => (d.open = false));
      closed = [];
    };
    window.addEventListener("beforeprint", openAll);
    window.addEventListener("afterprint", restore);
    return () => {
      window.removeEventListener("beforeprint", openAll);
      window.removeEventListener("afterprint", restore);
    };
  }, []);

  // Tras unir, cancelar o quitar, la página se refresca y el botón que abrió la ventana ya no existe: el foco pasa al
  // botón nuevo de la campaña (y no se pierde en <body>)
  const campaignControls = useRef<HTMLSpanElement>(null);
  const refocus = useRef(false);
  const campaignState = p.campaign ? `${p.campaign.id}:${p.campaign.pending}` : "";
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    campaignControls.current?.querySelector<HTMLElement>("button")?.focus();
  }, [campaignState]);
  const onCampaignChange = () => {
    refocus.current = true;
  };

  // Al descartar el aviso se quita también de la dirección, para que no vuelva al recargar
  const dismiss = () => {
    setNotice(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("saved");
    window.history.replaceState(null, "", url);
  };

  return (
    <header className={`${sheetBox} p-4`}>
      <CharacterNotices>
        {/* Resultado de unir, cancelar o quitar de una campaña */}
        <div className="print:hidden">
          <CharacterNoticeArea />
        </div>
        {notice && (
          <p role="status" className="mb-4 flex items-center gap-2 rounded-md border border-success/40 bg-success/10 px-3 py-2 text-sm text-success print:hidden">
            <CircleCheck size={16} aria-hidden="true" className="shrink-0" />
            <span className="flex-1">{notice}</span>
            <button type="button" onClick={dismiss} aria-label="Cerrar aviso" className="rounded-md p-1 hover:text-fg">
              <X size={16} aria-hidden="true" />
            </button>
          </p>
        )}

        <div className="flex gap-4">
          {/* Retrato, con el nivel en un rombo y el estado encima. En móvil, de 64 px: la cabecera ocupaba toda la primera
              pantalla y los PG, las características y las pestañas quedaban por debajo (auditoría UI/UX 30-11, SHEET-03) */}
          <div className="flex w-16 shrink-0 flex-col gap-1.5 md:w-28">
            <div className="relative">
              <div className="flex size-16 items-center md:size-28 justify-center overflow-hidden rounded-lg border-2 border-brand bg-surface text-muted">
                {p.portraitUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.portraitUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <UserIcon size={28} aria-hidden="true" className="md:size-10" />
                )}
              </div>
              <span className="absolute -bottom-2.5 left-1/2 flex size-6 -translate-x-1/2 rotate-45 items-center justify-center rounded-sm bg-brand md:-bottom-3.5 md:size-8">
                <span className="-rotate-45 font-heading text-xs font-extrabold text-fg md:text-sm">
                  <span className="sr-only">Nivel </span>{p.level}
                </span>
              </span>
              <StatusBadge status={p.status} isOwner={p.isOwner} />
            </div>
            <span className="h-2 md:h-3.5" aria-hidden="true" />
            {p.isOwner && p.level < MAX_LEVEL && (
              <Link
                href={`/characters/${p.id}/level-up`}
                className={`${sideButton} text-fg hover:border-brand hover:bg-brand/15`}
              >
                <MaskIcon src={sheetUiSrc("level-up")} size={16} /> <span className="max-md:sr-only">Subir nivel</span>
              </Link>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-start justify-between gap-2">
              {/* El pronombre va junto al nombre pero fuera del <h1>: dentro, el lector anunciaba «Borin Prueba Ella» como
                  nombre del personaje (auditoría UI/UX 30-11, SHEET-04) */}
              <div className="min-w-0">
                <h1 className="inline text-balance break-words font-heading text-2xl font-extrabold leading-tight text-fg md:text-3xl">
                  {p.name}
                </h1>
                {p.pronouns && (
                  <span className="ml-2 align-middle font-body text-xs font-semibold text-muted">
                    <span className="sr-only">Pronombres: </span>{p.pronouns}
                  </span>
                )}
              </div>
              {p.isOwner && (
                <div className="flex shrink-0 items-center print:hidden">
                  <Link href={`/characters/${p.id}/pdf`} aria-label="Ver e imprimir en PDF" title="Imprimir" className={iconButton}>
                    <Printer size={16} aria-hidden="true" />
                  </Link>
                  <Link href={`/characters/${p.id}/edit`} aria-label="Editar" title="Editar" className={iconButton}>
                    <Pencil size={16} aria-hidden="true" />
                  </Link>
                  {/* Borrar el último nivel: arriba, junto a editar, y no bajo «Subir nivel», donde se confundía con la acción
                      frecuente. Pide confirmación en un diálogo */}
                  {p.level >= 2 && (
                    <DeleteLevel
                      characterId={p.id}
                      level={p.level}
                      redirectTo={`/characters/${p.id}?saved=level-deleted`}
                      iconOnly
                      buttonClass={`${iconButton} hover:text-danger`}
                    />
                  )}
                </div>
              )}
            </div>
            {/* Datos a la izquierda; inspiración e iniciativa a su lado, abajo a la derecha */}
            <div className="mt-1 flex flex-1 flex-wrap gap-x-4 gap-y-3">
            <div className="min-w-44 flex-1">
            {/* Identidad en una línea (clase · especie · trasfondo) y, debajo, los datos de progreso */}
            <div className="space-y-1 text-sm">
              {identity && <p className="font-semibold text-fg">{identity}</p>}
              <p className="text-muted">
                Exp. {p.xp.toLocaleString("es-ES")}{next !== null && `/${next.toLocaleString("es-ES")}`}
                {" "}<span aria-hidden="true" className="px-1">·</span>{" "}
                Competencia <span className="ml-0.5 rounded-md bg-surface px-1.5 text-xs font-bold text-fg">{fmtMod(p.proficiencyBonus)}</span>
              </p>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              {p.campaign ? (
                p.campaign.pending ? (
                  <span className="text-muted">
                    Pendiente de aprobación en{" "}
                    <Link href={`/campaigns/${p.campaign.id}`} className="relative text-brand-soft after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] hover:underline">
                      {p.campaign.name}
                    </Link>
                  </span>
                ) : (
                  <Link href={`/campaigns/${p.campaign.id}`} className="relative text-brand-soft after:absolute after:-inset-y-2 after:inset-x-0 after:content-[''] hover:underline">
                    {p.campaign.name}
                  </Link>
                )
              ) : (
                <span className="text-muted">Sin campaña</span>
              )}
              {p.isOwner && (
                <span ref={campaignControls} className="print:hidden">
                  {p.campaign ? (
                    <LeaveCampaignButton
                      characterId={p.id}
                      name={p.name}
                      campaignName={p.campaign.name}
                      pending={p.campaign.pending}
                      isDm={p.campaign.isDm}
                      onDone={onCampaignChange}
                    />
                  ) : (
                    <JoinCampaignDialog
                      characterId={p.id}
                      name={p.name}
                      campaigns={p.joinable}
                      systemName={p.systemName}
                      onDone={onCampaignChange}
                    />
                  )}
                </span>
              )}
            </div>
            </div>
            {/* En móvil, Inspiración e Iniciativa en una fila; desde sm, apiladas junto a los datos */}
            <div className="flex w-full flex-row gap-2 self-end sm:w-44 sm:flex-col [&>*]:min-w-0 [&>*]:flex-1 sm:[&>*]:flex-none">
              <InspirationBox characterId={p.id} initial={p.inspiration} isOwner={p.isOwner} />
              <button
                type="button"
                aria-haspopup="dialog"
                data-print="text"
                onClick={p.show({ kind: "initiative" })}
                // Mismo marco que Inspiración: solo el número (lo que se tira) va en rojo
                className="h-10 w-full rounded-md border border-line-strong px-3 font-heading text-sm font-bold text-fg transition-colors hover:border-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft"
              >
                Iniciativa <span className="text-brand-soft">{fmtMod(p.initiative)}</span>
              </button>
            </div>
            </div>
          </div>
        </div>
      </CharacterNotices>
    </header>
  );
}
