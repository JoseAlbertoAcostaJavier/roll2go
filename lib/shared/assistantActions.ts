/* Acciones confirmadas del Asistente de Rol (fase 6). Módulo puro, compartido por el servidor y el panel.

   El asistente nunca cambia un personaje por su cuenta (§13 y AC-26):
   1. Si el dueño pide un cambio en su ficha («prepárame Bola de fuego», «equípame la armadura de cuero»), el servidor
      lo comprueba con las mismas reglas que la ficha y, si se puede, devuelve una propuesta: qué cambia y la versión
      de los datos que toca.
   2. El panel la muestra con «Aplicar» y «Descartar». El modelo solo la explica; no dice que esté hecha.
   3. Al aplicar, el servidor vuelve a cargar el personaje: si esos datos han cambiado desde la propuesta, no hace nada
      (409); si no, aplica la operación con el servicio de la ficha, que vuelve a validarla. */

export type ActionType = "prepareSpell" | "unprepareSpell" | "equipItem" | "unequipItem";
export const ACTION_TYPES: readonly ActionType[] = ["prepareSpell", "unprepareSpell", "equipItem", "unequipItem"];

export type ActionRef = { book: string; key: string };

export type AssistantAction = {
  type: ActionType;
  characterId: string;
  /** Lo que hace, en una frase («Preparar Bola de fuego como conjuro de Mago»). */
  label: string;
  /** Cambios que se verán en la ficha («Conjuros preparados de Mago: 4 de 6 → 5 de 6»). */
  changes: string[];
  /** Conjuro y clase (conjuros) o línea del inventario (objetos). */
  spell?: ActionRef;
  casterClass?: ActionRef;
  itemId?: string;
  /** Huella de los datos que toca la acción cuando se propuso: si cambian, la acción ya no se aplica. */
  version: string;
};

export type ActionIntent = { type: ActionType; text: string };

const fold = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/* Peticiones de cambio, solo en imperativo o con «quiero…»: «¿debería preparar…?» es una consulta, no una orden. */
const INTENTS: [RegExp, ActionType][] = [
  [/\b(desprepara(?:me)?|quita(?:me)? de (?:mis |los )?preparados|deja de preparar|quiero dejar de preparar)\b/, "unprepareSpell"],
  [/\b(prepara(?:me)?|quiero preparar(?:me)?)\b/, "prepareSpell"],
  [/\b(desequipa(?:me)?|quita(?:te|me)|quiero quitarme|quiero desequipar(?:me)?)\b/, "unequipItem"],
  [/\b(equipa(?:me)?|ponme|ponte|quiero equipar(?:me)?|quiero ponerme)\b/, "equipItem"],
];

/** Petición de cambio en la pregunta (o null): el tipo y el texto donde buscar el conjuro o el objeto. */
export function actionIntent(question: string): ActionIntent | null {
  const q = fold(question);
  for (const [re, type] of INTENTS) {
    const m = re.exec(q);
    if (m) return { type, text: q.slice(m.index + m[0].length) };
  }
  return null;
}

/** Huella corta y estable de un valor (FNV-1a de su JSON): sirve para saber si los datos han cambiado. */
export function versionOf(value: unknown): string {
  const text = JSON.stringify(value ?? null);
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

const isRef = (v: unknown): v is ActionRef =>
  !!v && typeof v === "object" && typeof (v as ActionRef).book === "string" && typeof (v as ActionRef).key === "string";

/** Valida la forma de una acción que vuelve del navegador (solo los campos del contrato). */
export function parseAction(raw: unknown): AssistantAction | null {
  if (!raw || typeof raw !== "object") return null;
  const a = raw as Record<string, unknown>;
  if (!ACTION_TYPES.includes(a.type as ActionType)) return null;
  if (typeof a.characterId !== "string" || !/^[a-f0-9]{24}$/i.test(a.characterId)) return null;
  if (typeof a.version !== "string" || a.version.length > 16) return null;
  const spellAction = a.type === "prepareSpell" || a.type === "unprepareSpell";
  if (spellAction && (!isRef(a.spell) || !isRef(a.casterClass))) return null;
  if (!spellAction && (typeof a.itemId !== "string" || !a.itemId || a.itemId.length > 64)) return null;
  return {
    type: a.type as ActionType,
    characterId: a.characterId,
    label: String(a.label ?? "").slice(0, 200),
    changes: Array.isArray(a.changes) ? a.changes.map(String).slice(0, 6) : [],
    ...(spellAction
      ? { spell: { book: (a.spell as ActionRef).book, key: (a.spell as ActionRef).key }, casterClass: { book: (a.casterClass as ActionRef).book, key: (a.casterClass as ActionRef).key } }
      : { itemId: a.itemId as string }),
    version: a.version,
  };
}
