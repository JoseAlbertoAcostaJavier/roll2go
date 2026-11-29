/* Contrato del Asistente de Rol contextual, compartido entre el panel (navegador) y la ruta /api/chat.

   El navegador pide un contexto; el servidor decide. Todo lo que manda el cliente son solicitudes: la ruta comprueba la
   propiedad del personaje o la pertenencia a la campaña, saca el sistema de esa entidad y el rol de la sesión. Nunca se
   aceptan `isDm`, `ownerId` ni permisos del cliente (si llegan, se ignoran).

   Fase 1: el modo personaje solo manda `characterId` (o nada, en el creador), la etapa y el paso. La ficha calculada y el
   borrador del creador (`draft`) llegan en la fase 2; el campo queda reservado y hoy el servidor lo ignora. */

/** Modo del asistente. «Ayuda de Roll2Go» no es un modo: es una intención transversal que no cambia el contexto. */
export type AssistantMode = "general" | "character" | "campaign";
export type AssistantIntent = "platform-help";

/** Etapa del personaje: creador, edición, ficha o subida de nivel. */
export type CharacterStage = "creation" | "edition" | "sheet" | "level-up";

export const ASSISTANT_MODES: readonly AssistantMode[] = ["general", "character", "campaign"];
export const CHARACTER_STAGES: readonly CharacterStage[] = ["creation", "edition", "sheet", "level-up"];

export const STAGE_LABELS: Record<CharacterStage, string> = {
  creation: "Creación",
  edition: "Edición",
  sheet: "Ficha",
  "level-up": "Subida de nivel",
};

/** Pasos del creador (los `#paso` de `CharacterCreator`). El servidor solo acepta estos: otro valor se descarta. */
export const CREATION_STEP_LABELS: Record<string, string> = {
  identidad: "Identidad",
  clase: "Clase",
  conjuros: "Conjuros",
  trasfondo: "Trasfondo",
  especie: "Especie",
  idiomas: "Idiomas",
  caracteristicas: "Características",
  informacion: "Información",
};

/** Referencia al catálogo, como la guarda el creador. */
export type DraftRef = { book: string; key: string };
type Ability = "str" | "dex" | "con" | "int" | "wis" | "cha";

/** Borrador del creador que viaja al asistente: solo las elecciones que cambian las reglas (sin imágenes, biografía ni
    tiradas firmadas). El servidor lo valida (forma, tamaño, rangos y libros permitidos) y lo trata como provisional. */
export type AssistantDraft = {
  name: string;
  species: DraftRef | null;
  lineage: DraftRef | null;
  size: "S" | "M" | "L" | null;
  speciesSkills: string[];
  background: DraftRef | null;
  bonus: Partial<Record<Ability, number>>;
  bgFeat: DraftRef | null;
  klass: DraftRef | null;
  subclass: DraftRef | null;
  classSkills: string[];
  method: "pointBuy" | "roll" | "standard" | "manual";
  base: Record<Ability, number | null>;
  /** Lo que aún falta por completar (etiquetas del creador). */
  missing: string[];
};

/** Tamaño máximo del borrador serializado: más grande, el servidor lo descarta. */
export const MAX_DRAFT_CHARS = 4000;

/** Cuerpo de POST /api/chat (además de `messages`). */
export type AssistantRequestContext = {
  mode: AssistantMode;
  /** Solo cuenta en modo general (y en el creador sin campaña): con personaje o campaña manda el de la entidad. */
  systemId?: string;
  campaignId?: string;
  characterId?: string;
  stage?: CharacterStage;
  /** Paso del creador o del asistente de nivel (p. ej. «class», «abilities»). Solo informativo. */
  step?: string;
  /** Borrador del creador (`AssistantDraft`): el servidor lo valida, lo limita y lo marca como provisional. */
  draft?: unknown;
  /** Aplicar las reglas y libros de la campaña del personaje (por defecto, sí). `false`: opciones teóricas. */
  adaptToCampaign?: boolean;
};

/** Contexto que registra una página con `AssistantContextScope`. Los nombres son solo para mostrarlos en el panel: no
    autorizan nada (el servidor vuelve a comprobarlo todo con los ids). */
export type AssistantScope =
  | {
      mode: "character";
      stage: CharacterStage;
      /** Sin id en el creador: el personaje aún no existe. */
      characterId?: string;
      /** Campaña del creador (`/characters/new?campaign=`); en el resto de etapas la deduce el servidor del personaje. */
      campaignId?: string;
      systemId: string;
      step?: string;
      stepLabel?: string;
      title: string;
      /** Campaña cuyas reglas se pueden aplicar (la aprobada del personaje o la del creador); solo para mostrarla. */
      campaign?: { id: string; name: string };
      /** Borrador del creador (solo en la etapa de creación). */
      draft?: AssistantDraft;
    }
  | {
      mode: "campaign";
      campaignId: string;
      systemId: string;
      title: string;
      role: "dm" | "player";
    };

/** Clave de la conversación de un contexto: cambia al cambiar de personaje o de campaña, no al cambiar de etapa o de
    paso del mismo personaje (la ficha y su edición comparten conversación). Activar o quitar «Adaptar a campaña»
    también empieza otra: las respuestas teóricas no se mezclan con las válidas para la campaña. */
export function scopeKey(scope: AssistantScope | null, adaptToCampaign = true): string | null {
  if (!scope) return null;
  if (scope.mode === "campaign") return `campaign:${scope.campaignId}`;
  const base = scope.characterId ? `character:${scope.characterId}` : `creation:${scope.systemId}:${scope.campaignId ?? ""}`;
  return scope.campaign && !adaptToCampaign ? `${base}:teorico` : base;
}

/** Lo que el panel manda a la ruta para un contexto registrado (o el modo general con el sistema elegido). */
export function requestContextOf(
  scope: AssistantScope | null,
  generalSystemId: string | null,
  adaptToCampaign = true,
): AssistantRequestContext {
  if (!scope) return { mode: "general", ...(generalSystemId ? { systemId: generalSystemId } : {}) };
  if (scope.mode === "campaign") return { mode: "campaign", campaignId: scope.campaignId };
  return {
    mode: "character",
    stage: scope.stage,
    ...(scope.characterId ? { characterId: scope.characterId } : { systemId: scope.systemId }),
    ...(scope.campaignId && !scope.characterId ? { campaignId: scope.campaignId } : {}),
    ...(scope.step ? { step: scope.step } : {}),
    ...(scope.stage === "creation" && scope.draft ? { draft: scope.draft } : {}),
    ...(scope.campaign && !adaptToCampaign ? { adaptToCampaign: false } : {}),
  };
}

/** Preguntas sugeridas según el contexto: por paso del creador, por etapa del personaje y por rol en la campaña. */
export function suggestionsFor(scope: AssistantScope | null): string[] {
  if (!scope) return GENERAL_SUGGESTIONS;
  if (scope.mode === "campaign") {
    return scope.role === "dm"
      ? ["Prepara un encuentro equilibrado para mi grupo", "Dame ideas para la próxima sesión", "¿Cómo aplico las reglas de la casa?"]
      : ["Resume el trasfondo de la campaña", "¿Qué reglas de la casa hay?", "¿Qué libros puedo usar en esta campaña?"];
  }
  if (scope.stage === "creation") return CREATION_SUGGESTIONS[scope.step ?? ""] ?? CREATION_SUGGESTIONS.identidad;
  return STAGE_SUGGESTIONS[scope.stage];
}

const GENERAL_SUGGESTIONS = [
  "¿Qué clase me recomiendas para empezar?",
  "¿Cómo funciona el combate?",
  "¿Cómo se crea un personaje?",
];

// Una por paso real del creador (Conjuros solo aparece si la clase lanza conjuros)
const CREATION_SUGGESTIONS: Record<string, string[]> = {
  identidad: ["Dame ideas de nombre y personalidad", "¿Qué clase me recomiendas para empezar?"],
  clase: ["¿Qué clase encaja con el estilo de juego que busco?", "Compara dos clases para mí"],
  conjuros: ["¿Qué trucos me recomiendas?", "¿Cómo funciona la concentración?"],
  trasfondo: ["¿Qué trasfondo encaja con mi clase?", "¿Qué dote de origen me conviene?"],
  especie: ["¿Qué especie combina bien con mi clase?", "¿Qué rasgos de especie son más útiles?"],
  idiomas: ["¿Qué idiomas son más útiles?"],
  caracteristicas: ["¿Cómo reparto mis características?", "¿Dónde pongo la bonificación del trasfondo?"],
  informacion: ["Ayúdame con la historia de mi personaje", "Dame ideas de rasgos de personalidad"],
};

const STAGE_SUGGESTIONS: Record<Exclude<CharacterStage, "creation">, string[]> = {
  sheet: ["¿Cuál es mi mejor ataque?", "¿Qué hago en mi primer turno de combate?", "Explícame mis rasgos de clase"],
  edition: ["Ayúdame con la historia de mi personaje", "Dame ideas de rasgos de personalidad"],
  "level-up": ["¿Qué gano al subir este nivel?", "¿Qué opción me conviene en este nivel?"],
};
