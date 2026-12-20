"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { ABILITY_NAMES, skillName } from "@/lib/rules/dnd2024/sheet/labels";
import type { FeatureUse } from "@/lib/rules/dnd2024/derive/featureUses";
import type { HitDicePool } from "@/lib/rules/dnd2024/sheet/rest";
import type { CustomCondition } from "@/lib/rules/dnd2024/sheet/sheet";
import AbilityStrip from "./AbilityStrip";
import CombatBox from "./CombatBox";
import HpBox from "./HpBox";
import ProficienciesBox from "./ProficienciesBox";
import ResourcesBox from "./ResourcesBox";
import ToolsBox from "./ToolsBox";
import { d20Expr } from "@/lib/utils/diceText";
import { RollButton, RollModeBar, RollProvider } from "./rolls";
import SensesBox from "./SensesBox";
import SheetHeader, { type SheetHeaderProps } from "./SheetHeader";
import SkillsBox from "./SkillsBox";
import StatDialog from "./StatDialog";
import StatusBox from "./StatusBox";
import TableBar from "./TableBar";
import { SheetTabProvider } from "./SheetTabContext";
import type { SheetTabId } from "@/lib/rules/dnd2024/sheet/sheetTabs";
import { hitArea } from "./statUi";
import type { RollKind } from "@/lib/rules/dnd2024/sheet/conditionRolls";
import { useStatDialog } from "./useStatDialog";
import { ViewParamsProvider } from "@/app/components/ui/viewParams";
import type { SheetData, StatusState } from "./types";

export type { SheetData } from "./types";

// Maqueta de la ficha:
// - Primera fila: identidad y puntos de golpe. Segunda: características (con salvaciones) y CA y velocidad.
// - Debajo, desde 1280 px, tres columnas: habilidades y competencias | pestañas | recursos, defensas, estados y sentidos.
// - Por debajo de 1280 px: las dos columnas de cajas a los lados y las pestañas debajo.
// - En móvil («modo mesa»), una sola columna con las cajas plegadas (`MobileCollapse`): las columnas se disuelven
//   (`contents`) y cada caja se ordena sola. Antes de las pestañas va lo que se mira en cada turno (estados, recursos y
//   habilidades); las de consulta (defensas, herramientas, competencias y sentidos), después. Al imprimir se mantiene el
//   orden de siempre.
const mobileFirst = "order-1 md:order-none print:order-none";
const mobileSkills = "order-2 md:order-none print:order-none";
const mobileLast = "order-4 md:order-none print:order-none";
const column = "contents md:flex md:min-w-0 md:flex-col md:gap-3 print:flex print:min-w-0 print:flex-col print:gap-3";
export default function SheetLayout({ d, header, headerKey, characterId, isOwner, version, pools, recoversOther, featureUses, customConditions, status, availableTabs, initialView, tabs, children }: {
  d: SheetData;
  /** Datos de la tarjeta de identidad. */
  header: SheetHeaderProps;
  /** Con otro aviso (p. ej. tras borrar un nivel desde la propia ficha) la tarjeta se monta de nuevo para mostrarlo. */
  headerKey: string;
  /** Si un descanso corto recuperaría algo más ahora (espacios de pacto, usos): para el aviso del diálogo. */
  recoversOther: boolean;
  /** Usos de los rasgos, para la caja de recursos. */
  featureUses: FeatureUse[];
  /** Estados creados por el jugador. */
  customConditions: CustomCondition[];
  characterId: string;
  isOwner: boolean;
  /** Cambia con cada escritura del personaje en el servidor (su `updatedAt`); remonta el editor de PG. */
  version: number;
  /** Dados de golpe por clase (línea bajo los PG). */
  pools: HitDicePool[];
  /** Inspiración heroica, estados y agotamiento (`statusOf`). */
  status: StatusState;
  /** Pestañas que tiene este personaje (la activa vive en memoria: `ViewParamsProvider`). */
  availableTabs: SheetTabId[];
  /** Vista con la que se abre la ficha (pestaña, filtros…), de la dirección de entrada; luego la dirección se limpia. */
  initialView: string;
  /** Navegación de pestañas (`SheetTabs`). */
  tabs: ReactNode;
  /** Paneles de las pestañas, pintados por la página. */
  children: ReactNode;
}) {
  const { open, show, close, detail } = useStatDialog(d);

  // Bonificador de la tirada de d20 del valor abierto (para el botón de tirar del diálogo)
  const rollOf = (stat: NonNullable<typeof open>["stat"]): { label: string; bonus: number; kind: RollKind } | null => {
    if (stat.kind === "ability") return { label: `${ABILITY_NAMES[stat.ability]}: prueba`, bonus: d.abilities[stat.ability].mod, kind: "check" };
    if (stat.kind === "save") {
      const save = d.saves.find((s) => s.ability === stat.ability);
      return save ? { label: `${ABILITY_NAMES[stat.ability]}: salvación`, bonus: save.total, kind: `save:${stat.ability}` } : null;
    }
    if (stat.kind === "skill") {
      const skill = d.skills.find((s) => s.id === stat.id);
      return skill ? { label: skillName(stat.id), bonus: skill.total, kind: "check" } : null;
    }
    return stat.kind === "initiative" ? { label: "Iniciativa", bonus: d.initiative, kind: "initiative" } : null;
  };
  const roll = open ? rollOf(open.stat) : null;

  return (
    <ViewParamsProvider initial={initialView}>
    <SheetTabProvider tabs={availableTabs}>
    <RollProvider conditions={status.conditions}>
    {/* En móvil, margen inferior para que el botón flotante del asistente no tape las últimas filas */}
    {/* Contenedor de consulta (@container): las tres columnas dependen del ancho real de la ficha, no del de la ventana,
        para que con el asistente acoplado pase a dos columnas en vez de apretarse */}
    <div className="@container space-y-3 max-md:pb-16 print:pb-0">
      <div className="flex flex-wrap items-center justify-between gap-2 min-[108rem]:pl-6 print:hidden">
        <Link href={header.backHref} className={`flex w-max items-center gap-1 text-sm text-muted hover:text-fg ${hitArea}`}>
          <ChevronLeft size={16} aria-hidden="true" /> Volver
        </Link>
        {/* En móvil el modo de tirada va en la barra de mesa, siempre a la vista */}
        <div className="max-md:hidden">
          <RollModeBar />
        </div>
      </div>

      <TableBar d={d} show={show} />

      <div className="grid animate-rise items-stretch gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <SheetHeader key={headerKey} {...header} initiative={d.initiative} proficiencyBonus={d.proficiencyBonus} inspiration={status.heroicInspiration} show={show} />
        <HpBox d={d} characterId={characterId} isOwner={isOwner} version={version} pools={pools} recoversOther={recoversOther} />
      </div>

      {/* `isolate` sin fondo: la cola del dragón (en CombatBox, z negativo) queda detrás de la caja y delante de la página */}
      <div className="isolate grid animate-rise items-stretch gap-3 md:grid-cols-[minmax(0,1fr)_14rem] @6xl:grid-cols-[minmax(0,1fr)_15rem]" style={{ animationDelay: "50ms" }}>
        <AbilityStrip d={d} show={show} />
        <CombatBox d={d} show={show} />
      </div>

      <div
        className="grid animate-rise grid-cols-1 items-start gap-3 md:grid-cols-2 @6xl:grid-cols-[17rem_minmax(0,1fr)_15rem]"
        style={{ animationDelay: "100ms" }}
      >
        <div className={column}>
          <div className={`min-w-0 ${mobileSkills}`}><SkillsBox skills={d.skills} show={show} characterId={characterId} isOwner={isOwner} /></div>
          <div className={`min-w-0 ${mobileLast}`}><ToolsBox tools={d.tools} /></div>
          <div className={`min-w-0 ${mobileLast}`}><ProficienciesBox d={d} /></div>
        </div>

        {/* Pestañas: en el centro cuando la ficha mide 1152 px o más; por debajo (o con el asistente acoplado), a todo el ancho tras las dos columnas de cajas; en móvil,
            justo después de las cajas de cada turno */}
        <div className="order-3 min-w-0 md:order-last md:col-span-2 @6xl:order-none @6xl:col-span-1 print:order-last">
          {tabs}
          {children}
        </div>

        <div className={column}>
          <div className={`min-w-0 ${mobileFirst}`}><ResourcesBox uses={featureUses} characterId={characterId} isOwner={isOwner} /></div>
          <StatusBox
            characterId={characterId}
            isOwner={isOwner}
            defenses={d.defenses}
            status={status}
            show={show}
            customConditions={customConditions}
            defensesClassName={mobileLast}
            statusClassName={`-order-1 md:order-none print:order-none`}
          />
          <div className={`min-w-0 ${mobileLast}`}><SensesBox d={d} /></div>
        </div>
      </div>

      {open && (
        <StatDialog {...detail(open.stat)} onClose={close} opener={open.opener}>
          {roll && (
            <div className="mt-4 flex justify-end print:hidden">
              <RollButton label={roll.label} expr={d20Expr(roll.bonus)} d20 kind={roll.kind} variant="plain" className="rounded-md bg-brand px-4 py-2 font-heading text-sm font-bold text-white no-underline! hover:bg-brand-hover">
                Tirar {d20Expr(roll.bonus)}
              </RollButton>
            </div>
          )}
        </StatDialog>
      )}
    </div>
    </RollProvider>
    </SheetTabProvider>
    </ViewParamsProvider>
  );
}
