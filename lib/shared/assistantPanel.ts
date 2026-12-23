/* Presentación del panel del Asistente de Rol (módulo puro, compartido por el servidor y el navegador): etiquetas de
   modo, datos de las tarjetas de contexto, vinculación manual en el modo general, detalles de las referencias y
   agrupación del historial. Nada de esto autoriza: el servidor vuelve a comprobarlo todo con los ids. */

import { REF_KIND_LABELS } from "@/lib/shared/references";
import type { AssistantScope } from "@/lib/shared/assistant";

/** Subtítulo de la cabecera: qué modo está activo. */
export function modeLabel(scope: AssistantScope | null): string {
  if (!scope) return "Asistente general";
  if (scope.mode === "campaign") return scope.role === "dm" ? "Modo director" : "Modo jugador";
  switch (scope.stage) {
    case "creation": return "Creación de personaje";
    case "edition": return "Edición de personaje";
    case "level-up": return "Subida de nivel";
    default: return "Ficha de personaje";
  }
}

/** Personaje que se puede vincular en el modo general (los propios). */
export type LinkableCharacter = { id: string; name: string; systemId: string; summary: string; portraitUrl: string | null };
/** Campaña que se puede vincular (de las que es miembro). */
export type LinkableCampaign = { id: string; name: string; systemId: string; role: "dm" | "player"; imageUrl: string | null };
export type LinkableData = { characters: LinkableCharacter[]; campaigns: LinkableCampaign[] };

/** Lo vinculado a mano: se convierte en el mismo contexto que registraría su página (la ficha o la campaña). */
export function scopeFromLink(link: { character: LinkableCharacter } | { campaign: LinkableCampaign }): AssistantScope {
  if ("character" in link) {
    const c = link.character;
    return {
      mode: "character", stage: "sheet", characterId: c.id, systemId: c.systemId, title: c.name,
      ...(c.summary ? { summary: c.summary } : {}), ...(c.portraitUrl ? { portraitUrl: c.portraitUrl } : {}), linked: true,
    };
  }
  const c = link.campaign;
  return {
    mode: "campaign", campaignId: c.id, systemId: c.systemId, title: c.name, role: c.role,
    ...(c.imageUrl ? { imageUrl: c.imageUrl } : {}), linked: true,
  };
}

/** Libros y homebrew de la campaña, para su tarjeta. `restricted: false` = todos los del sistema; en `books`, entonces, solo los del director. */
export type CampaignPanelInfo = {
  restricted: boolean;
  books: { id: string; label: string; name: string }[];
  homebrew: boolean;
  imageUrl: string | null;
};

/** Qué ve cada rol en la campaña (imagen 101): solo descriptivo; los filtros reales están en el servidor. */
export const CAMPAIGN_ACCESS: Record<"dm" | "player", { icon: "lock" | "book" | "shield" | "users" | "eye"; label: string; hint: string }[]> = {
  player: [
    { icon: "lock", label: "Sistema bloqueado", hint: "El de la campaña" },
    { icon: "book", label: "Libros permitidos", hint: "Solo los que admite la campaña" },
    { icon: "shield", label: "Información autorizada", hint: "Sin notas ni secretos del director" },
  ],
  dm: [
    { icon: "lock", label: "Sistema bloqueado", hint: "El de la campaña" },
    { icon: "users", label: "Personajes del grupo", hint: "Incluidos los pendientes de aprobar" },
    { icon: "eye", label: "Notas privadas y secretos", hint: "Solo tú los ves" },
  ],
};

/** Detalle de una referencia para su tarjeta (lo calcula el servidor con la entrada real). */
export type RefDetail = { book: string; key: string; detail: string; summary: string };

/** «Conjuro de nivel 1 · XPHB», «Truco · XPHB», «Dote · XPHB». */
export function refDetailLabel(kind: string, book: string, spellLevel?: number): string {
  const what = kind === "spell" && typeof spellLevel === "number"
    ? spellLevel === 0 ? "Truco" : `Conjuro de nivel ${spellLevel}`
    : REF_KIND_LABELS[kind] ?? "Entrada";
  return book ? `${what} · ${book}` : what;
}

/** Texto del recuento de referencias del pie («1 referencia del compendio», «3 referencias…»). */
export const refCountLabel = (n: number) => `${n} ${n === 1 ? "referencia" : "referencias"} del compendio`;

/** Conversación del historial (panel y Ajustes). */
export type ConversationRow = {
  key: string;
  group: "character" | "campaign" | "general";
  /** «General», «Personaje» o «Campaña» (Ajustes). */
  kind: string;
  title: string;
  /** Subtítulo: «Guerrero · D&D 2024», «Curse of Strahd · Director», «D&D 2024». */
  detail: string;
  /** Dónde se retoma (la ficha, la campaña o el creador); null en las generales, que se retoman en el propio panel. */
  href: string | null;
  systemId: string;
  messages: number;
  updatedAt: string;
};

export const CONVERSATION_GROUPS: { id: ConversationRow["group"]; label: string }[] = [
  { id: "character", label: "Personajes" },
  { id: "campaign", label: "Campañas" },
  { id: "general", label: "Generales" },
];

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Conversaciones agrupadas (Personajes, Campañas, Generales), filtradas por el buscador; sin grupos vacíos. */
export function groupConversations(rows: ConversationRow[], query = ""): { id: ConversationRow["group"]; label: string; rows: ConversationRow[] }[] {
  const q = fold(query.trim());
  const match = (r: ConversationRow) => !q || fold(`${r.title} ${r.detail}`).includes(q);
  return CONVERSATION_GROUPS.map((g) => ({ ...g, rows: rows.filter((r) => r.group === g.id && match(r)) })).filter((g) => g.rows.length > 0);
}

/** Página del compendio que se está viendo (`/systems/<sistema>/<sección>/<entrada>`): da el sistema por defecto del
    modo general y unas sugerencias sobre la entrada. Solo es una pista: no autoriza nada. */
export type CompendiumHint = { systemId: string; kind?: "species" | "class" | "feat" | "background"; name?: string };

const SECTION_KINDS: Record<string, CompendiumHint["kind"]> = {
  species: "species", classes: "class", feats: "feat", backgrounds: "background",
};

export function compendiumHint(pathname: string | null, systemIds: readonly string[]): CompendiumHint | null {
  const m = /^\/systems\/([^/]+)(?:\/([^/]+)(?:\/([^/]+))?)?/.exec(pathname ?? "");
  if (!m) return null;
  let systemId: string;
  try {
    systemId = decodeURIComponent(m[1]);
  } catch {
    return null;
  }
  if (!systemIds.includes(systemId)) return null;
  const kind = m[2] ? SECTION_KINDS[m[2]] : undefined;
  if (!kind || !m[3]) return { systemId, ...(kind ? { kind } : {}) };
  let slug = m[3];
  try {
    slug = decodeURIComponent(slug);
  } catch {}
  const words = slug.replace(/-+/g, " ").trim();
  return words ? { systemId, kind, name: words.charAt(0).toLocaleUpperCase("es") + words.slice(1) } : { systemId, kind };
}

/** Sugerencias para la entrada del compendio que se está viendo (solo especies y clases, con nombre). */
export function compendiumSuggestions(hint: CompendiumHint | null): string[] {
  if (!hint?.name) return [];
  if (hint.kind === "species") return [`¿Qué clases combinan bien con ${hint.name}?`, `Explícame los rasgos de ${hint.name}`];
  if (hint.kind === "class") return [`¿Cómo se juega un ${hint.name} a nivel 1?`, `¿Qué subclase de ${hint.name} me recomiendas?`];
  return [];
}

/** Tarjeta de inicio: qué puede hacer el asistente, con la pregunta que envía. */
export type StartTile = { icon: "rules" | "character" | "encounter" | "help" | "session" | "threads" | "party" | "lore" | "house"; title: string; text: string; question: string };

/** Modo general (sección 8 de la propuesta de rediseño): no necesitan sistema salvo «Encuentros». */
export const GENERAL_TILES: StartTile[] = [
  { icon: "rules", title: "Reglas de juego", text: "Resuelve tus dudas", question: "¿Cómo funciona el combate?" },
  { icon: "character", title: "Personajes", text: "Crea y optimiza", question: "¿Qué clase es mejor para principiantes?" },
  { icon: "encounter", title: "Encuentros", text: "Prepara combates", question: "Ayúdame a preparar un encuentro para mi grupo" },
  { icon: "help", title: "Roll2Go", text: "Aprende a usar la web", question: "¿Qué puedo hacer en Roll2Go?" },
];

/** Modo campaña (sección 9): las consultas sugeridas de cada rol, con título y explicación. */
export const CAMPAIGN_TILES: Record<"dm" | "player", StartTile[]> = {
  dm: [
    { icon: "session", title: "Próxima partida", text: "Organiza escenas y acontecimientos", question: "Dame ideas para la próxima partida" },
    { icon: "encounter", title: "Diseñar un encuentro", text: "Adaptado a tu grupo", question: "Prepara un encuentro equilibrado para mi grupo" },
    { icon: "threads", title: "Hilos narrativos", text: "Recupera tramas pendientes", question: "Resume los hilos narrativos abiertos" },
    { icon: "party", title: "Analizar el grupo", text: "Fortalezas y debilidades", question: "Analiza las capacidades del grupo" },
  ],
  player: [
    { icon: "lore", title: "Lo que sabemos", text: "La historia hasta ahora", question: "¿Qué sabemos de la campaña hasta ahora?" },
    { icon: "session", title: "Última partida", text: "Qué pasó en la anterior", question: "¿Qué pasó en la última partida?" },
    { icon: "house", title: "Reglas de la casa", text: "Cómo se juega en esta mesa", question: "¿Qué reglas de la casa utilizamos?" },
    { icon: "party", title: "PNJ conocidos", text: "A quién habéis conocido", question: "¿Qué PNJ hemos conocido?" },
  ],
};

/** Tamaño del panel en escritorio: flotante (ancho ajustable), ampliado o pantalla completa. En móvil siempre ocupa la
    pantalla. */
export type PanelSize = { mode: "floating" | "expanded" | "full"; width: number };
export const PANEL_WIDTH = { min: 380, default: 440, max: 760, expanded: 720 } as const;
export const DEFAULT_PANEL: PanelSize = { mode: "floating", width: PANEL_WIDTH.default };

/** Tamaño guardado (localStorage): lo que no sea válido vuelve al de por defecto. */
export function parsePanelSize(raw: string | null): PanelSize {
  try {
    const v = JSON.parse(raw ?? "") as Partial<PanelSize>;
    const mode = v.mode === "expanded" || v.mode === "full" ? v.mode : "floating";
    const width = typeof v.width === "number" && Number.isFinite(v.width) ? clampWidth(v.width) : PANEL_WIDTH.default;
    return { mode, width };
  } catch {
    return DEFAULT_PANEL;
  }
}

export const clampWidth = (w: number) => Math.round(Math.min(PANEL_WIDTH.max, Math.max(PANEL_WIDTH.min, w)));
