import { ChevronDown, TriangleAlert } from "lucide-react";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { sheetUiSrc } from "@/lib/utils/icons";
import HelpTitle from "./SheetHelp";
import { panelTitle, sheetBox, statButton } from "./statUi";
import type { SheetData, ShowStat } from "./types";
import { FeetNumber, UnitLabel } from "@/app/components/ui/DistanceUnit";

/* Clase de armadura y velocidad, como el panel «AC/SPEED» de la hoja de Roll20: cada fila lleva la etiqueta en
   mayúsculas, el valor dentro de su silueta (el escudo `ac` y el hexágono `speed`, en contorno gris que se aviva al pasar
   el ratón) y una flecha; abre su desglose. La cola del dragón asoma por detrás de la esquina superior derecha. */
const row = `${statButton} group grid flex-1 grid-cols-[minmax(0,1fr)_2.375rem_1rem] items-center gap-2 rounded-md px-1 py-1.5 text-left`;
const label = "flex items-center gap-1.5 text-[0.8125rem] font-semibold uppercase leading-tight text-fg";
const shape = "relative flex size-[2.375rem] items-center justify-center";
const outline = "absolute inset-0 m-auto text-line-strong transition-colors group-hover:text-brand-soft";
const value = "relative font-heading text-base font-semibold text-fg";
const chevron = <ChevronDown size={16} aria-hidden="true" className="text-muted transition-colors group-hover:text-fg" />;

export default function CombatBox({ d, show }: { d: Pick<SheetData, "ac" | "armorWarning" | "speed">; show: ShowStat }) {
  return (
    <section aria-label="Clase de armadura y velocidad" className={`${sheetBox} relative flex flex-col p-3`}>
      <span aria-hidden="true" className="pointer-events-none absolute -right-14 -top-[35px] -z-10 hidden text-brand min-[96rem]:block print:hidden">
        <MaskIcon src={sheetUiSrc("tail")} size={76} className="block !h-[168px]" />
      </span>
      <HelpTitle as="h2" topic="ca-velocidad" headingClass={panelTitle} className="mb-1">CA / Velocidad</HelpTitle>
      <button type="button" aria-haspopup="dialog" data-print="text" onClick={show({ kind: "ac" })} className={`${row} border-b border-line`}>
        <span className={label}>
          Clase de armadura
          {d.armorWarning && <TriangleAlert size={13} className="shrink-0 text-brand-soft" role="img" aria-label={d.armorWarning} />}
        </span>
        <span className={shape}>
          <MaskIcon src={sheetUiSrc("ac")} size={38} className={outline} />
          <span className={value}>{d.ac}</span>
        </span>
        {chevron}
      </button>
      <button type="button" aria-haspopup="dialog" data-print="text" onClick={show({ kind: "speed" })} className={row}>
        <span className={label}>
          <span>Velocidad <span className="font-normal normal-case text-muted">(<UnitLabel />)</span></span>
        </span>
        <span className={shape}>
          <MaskIcon src={sheetUiSrc("speed")} size={38} className={outline} />
          <span className={value}><FeetNumber feet={d.speed} /></span>
        </span>
        {chevron}
      </button>
    </section>
  );
}
