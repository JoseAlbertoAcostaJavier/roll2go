/* Piezas de estilo compartidas (DESIGN.md): un único sitio para cumplir las reglas del sistema. Esquinas: 6px (rounded-md)
   en controles, 12px (rounded-xl) en tarjetas y paneles, redondo en chips y avatares. */

export const field =
  "w-full rounded-md border border-line-strong bg-surface-inset px-3 py-2.5 text-fg placeholder:text-muted focus:border-brand focus:outline-none disabled:opacity-60";
export const labelClass = "mb-1.5 block text-sm font-semibold";
export const card = "rounded-xl border border-line bg-panel p-5 sm:p-6";
/** Caja de la ficha visual: borde neutro; los títulos ganan peso por tipografía, sin barra roja (DESIGN.md). */
export const sheetCard = "rounded-xl border border-line bg-panel p-4 sm:p-6";
export const cardTitle =
  "mb-4 font-heading text-xl font-bold";
/** h1 de una página, con el tamaño de PageHeader «standard» (32px). Mejor usar PageHeader directamente. */
export const pageTitle = "font-heading text-[2rem] font-extrabold leading-tight text-fg";

/** La acción principal de la zona: la única en rojo (la regla del dado único). */
export const primaryButton =
  "flex items-center gap-2 rounded-md bg-brand px-5 py-2.5 font-heading font-bold text-white transition-colors not-disabled:hover:bg-brand-hover disabled:opacity-50";
/** Acción secundaria (buscar, enviar mensaje): sin rojo, para que el rojo señale solo la acción principal. */
export const secondaryButton =
  "flex items-center justify-center gap-2 rounded-md border border-line-strong bg-panel px-5 py-2.5 font-heading font-bold text-fg transition-colors not-disabled:hover:border-fg disabled:opacity-50";
/** Secundaria sobre una ilustración (portadas del Inicio): cristal translúcido con desenfoque, que se lee sobre cualquier
    imagen sin tapar la ilustración. */
export const glassButton =
  "flex items-center justify-center gap-2 rounded-md bg-white/10 px-5 py-2.5 font-heading font-bold text-fg ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/15 hover:ring-white/35";
/** Variante compacta de `secondaryButton` para las acciones en línea. */
export const secondaryButtonSm =
  "flex items-center gap-1.5 rounded-md border border-line-strong bg-panel px-3 py-1.5 text-sm font-semibold text-fg transition-colors hover:border-fg disabled:hover:border-line-strong disabled:opacity-50";
/** Acción terciaria (cancelar, ver todos): sin caja, solo texto que se aclara al pasar. */
export const ghostButton =
  "inline-flex min-h-10 items-center gap-1.5 rounded-md px-3 text-sm font-semibold text-muted transition-colors hover:bg-panel hover:text-fg disabled:opacity-50";
/** Botón de solo icono con objetivo táctil de 44px (WCAG 2.5.8 con margen); lleva siempre `aria-label`. */
export const iconButton =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted transition-colors hover:bg-panel hover:text-fg disabled:opacity-50";

/** Chip de filtro; el activo añade `chipActive`. */
export const chip =
  "inline-flex min-h-8 items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm text-muted transition-colors hover:border-line-strong hover:text-fg";
export const chipActive = "border-brand bg-brand/10 text-fg";
/** Etiqueta de estado («Borrador», «Retirado»): neutra; el color, solo si cambia lo que el usuario puede hacer. */
export const badge = "inline-flex items-center rounded-full border border-line px-2 py-px text-xs font-semibold text-muted";

export const errorClass = "mt-1 text-xs text-danger";
export const successClass = "text-sm text-success";
