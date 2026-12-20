import { ABILITY_ABBR } from "@/lib/rules/dnd2024/sheet/labels";
import type { Ability } from "@/lib/rules/types";

// «CAR» → «Car», para el título de una habilidad: «Engaño (Car)»
export const abbr = (a: Ability) => ABILITY_ABBR[a][0] + ABILITY_ABBR[a].slice(1).toLowerCase();

// Valores que abren su detalle: el área entera se puede pulsar, sin parecer un botón de acción. Al imprimir se ven
// como texto (`data-print`, ver globals.css)
export const statButton =
  "cursor-pointer transition-colors hover:border-line-strong hover:bg-surface focus-visible:outline-2 focus-visible:outline-brand-soft";
// Caja de la ficha, su título y sus piezas (etiquetas, recuadros, rótulos pequeños)
/** Agranda la zona pulsable de un botón de icono pequeño (unos 36 px) con un pseudoelemento invisible, sin mover nada. */
export const hitArea = "relative after:absolute after:-inset-2 after:content-[''] print:after:hidden";
export const sheetBox = "rounded-xl border border-line bg-panel";
export const sheetSideBox = "rounded-xl border border-line bg-panel p-3";
/** Título sin adorno: el peso lo da la tipografía (barras de sección de las pestañas, títulos plegables en móvil). */
export const boxHeading = "font-heading text-base font-bold text-fg";
/** Título de caja, como en la hoja de Roll20: rótulo en mayúsculas espaciadas con el color de acento, sin trazo debajo
 *  (SHEET-09). El acento es el rojo brasa de la marca, no el dorado de Roll20: la ficha sigue en la familia pizarra. */
export const panelTitle = "font-heading text-[0.9375rem] font-semibold uppercase leading-snug tracking-wide text-brand-soft";
export const boxTitle = `${panelTitle} mb-1`;
export const subLabel = "mb-1 text-xs font-semibold text-muted";
export const abbrChip = "shrink-0 rounded-md bg-surface px-1.5 py-0.5 text-xs font-bold text-fg";
export const tagChip = "rounded-md bg-surface px-1.5 py-0.5 text-xs font-medium text-fg";
export const fieldBox = "flex min-h-9 flex-wrap items-center gap-1 rounded-md border border-line p-1";
// Interruptor (casilla nativa con forma de píldora), como el de Roll20: apagado, pista gris y botón claro a la izquierda;
// encendido, pista roja y botón blanco a la derecha. Para preparar conjuros, equipar objetos y los filtros de sí/no
export const switchTrack = "group relative inline-flex h-[1.125rem] w-8 shrink-0 cursor-pointer items-center rounded-full bg-line-strong/70 transition-colors has-checked:bg-brand has-disabled:cursor-not-allowed has-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft";
export const switchThumb = "pointer-events-none absolute left-0.5 grid size-3.5 place-items-center rounded-full bg-white/80 shadow-sm transition-transform peer-checked:translate-x-3.5 peer-checked:bg-white";

/** Texto llano de una descripción (sin etiquetas BBCode), para el resumen de dos líneas de las filas. */
export const plainText = (source: string) => source.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();

// Barra de sección de las pestañas: título a la izquierda y, a la derecha, las columnas o los controles
export function SectionBar({ title, lead, extra, children }: { title: string; lead?: React.ReactNode; extra?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md bg-surface px-3 py-1.5">
      {lead}
      {/* Rótulo de la sección (Ataques, Acciones…) con el color de acento, como los encabezados de sección de Roll20 */}
      <h3 className="font-heading text-base font-semibold text-brand-soft">{title}</h3>
      {extra && <span className="text-xs text-muted">{extra}</span>}
      {children && <div className="ml-auto flex items-center gap-3 text-xs font-medium text-fg">{children}</div>}
    </div>
  );
}

/** Caja del valor de una habilidad, con la misma progresión que su marca de competencia (como en Roll20):
 *  sin competencia, carbón sin borde; media, el mismo fondo con un borde fino rojo apagado; competencia, fondo carmesí
 *  oscuro con borde rojo vivo; pericia, carmesí más intenso con doble marco (borde, canal oscuro y un segundo marco). */
export const PROFICIENCY_BOX = {
  none: "border-transparent bg-[#18181B] text-[#F4F4F5]",
  half: "border-[#7A3434] bg-[#18181B] text-[#F4F4F5]",
  proficient: "border-[#B93838] bg-[#5C1D1D] text-[#F4F4F5]",
  expertise: "border-[#B93838] bg-[#732222] text-[#F4F4F5] shadow-[inset_0_0_0_2px_#2A0D0D,inset_0_0_0_3px_#B93838]",
} as const;
export type ProficiencyLevel = keyof typeof PROFICIENCY_BOX;

export const chip = "flex h-14 flex-col items-center justify-center rounded-md border border-line bg-surface px-2 text-center";
export const chipLabel = "flex items-center gap-1 text-xs font-semibold text-muted";
export const chipValue = "font-heading text-xl font-extrabold leading-tight";

// Marca de competencia, un solo marcador: sin competencia = anillo atenuado, competencia = punto relleno,
// pericia = punto relleno dentro de un anillo (círculo dentro de círculo)
export function ProficiencyDot({ level }: { level: 0 | 1 | 2 }) {
  const label = level === 2 ? "Pericia" : level === 1 ? "Competencia" : "Sin competencia";
  return (
    <span
      title={label}
      className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border ${
        level === 0 ? "border-muted/50" : level === 1 ? "border-fg bg-fg" : "border-fg"
      }`}
    >
      {level === 2 && <span className="h-1.5 w-1.5 rounded-full bg-fg" />}
      <span className="sr-only">{label}</span>
    </span>
  );
}
