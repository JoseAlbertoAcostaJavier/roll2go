// Borrador del creador para el Asistente de Rol: se valida la forma (lo que llega del navegador no es de fiar), se
// quitan las referencias de libros que el usuario no puede usar y se monta una hoja provisional para `derive`, igual
// que la ficha lateral del creador. Nada de esto se guarda: es solo contexto para el modelo.
import type { Ability, Ref } from "@/lib/rules/types";
import { ABILITIES } from "@/lib/rules/types";
import type { Dnd2024Sheet } from "@/lib/rules/dnd2024/sheet/sheet";
import { ABILITY_METHODS } from "@/lib/rules/dnd2024/sheet/sheet";
import { asRef, isObj, isStringList } from "@/lib/rules/dnd2024/creation/rawInput";
import { MAX_DRAFT_CHARS, type AssistantDraft } from "@/lib/shared/assistant";

const MAX_TEXT = 80;
const MAX_LIST = 12;
const MAX_REF_PART = 120;

const text = (v: unknown, max = MAX_TEXT) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, max) : "");
const ref = (v: unknown): Ref | null => {
  if (v === null || v === undefined) return null;
  const r = asRef(v);
  return r && r.book && r.key && r.book.length <= MAX_REF_PART && r.key.length <= MAX_REF_PART ? r : null;
};
const list = (v: unknown, max = MAX_LIST) =>
  isStringList(v) ? v.filter((s) => s.length > 0 && s.length <= MAX_TEXT).slice(0, max) : [];

/** Valida el borrador. null si no es un objeto, si pasa del tamaño máximo o si su forma no es la de un borrador. */
export function parseAssistantDraft(raw: unknown): AssistantDraft | null {
  if (!isObj(raw)) return null;
  let size: number;
  try {
    size = JSON.stringify(raw).length;
  } catch {
    return null;
  }
  if (size > MAX_DRAFT_CHARS) return null;

  const method = ABILITY_METHODS.includes(raw.method as Dnd2024Sheet["abilityMethod"])
    ? (raw.method as AssistantDraft["method"])
    : "pointBuy";
  // Puntuaciones base: enteros de 1 a 20 (o sin elegir)
  const baseIn = isObj(raw.base) ? raw.base : {};
  const base = Object.fromEntries(
    ABILITIES.map((a) => {
      const v = baseIn[a];
      return [a, Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 20 ? (v as number) : null];
    }),
  ) as AssistantDraft["base"];
  // Bonificación del trasfondo: +1 o +2 por característica, 3 en total como mucho
  const bonusIn = isObj(raw.bonus) ? raw.bonus : {};
  const bonus: Partial<Record<Ability, number>> = {};
  let total = 0;
  for (const a of ABILITIES) {
    const v = bonusIn[a];
    if ((v === 1 || v === 2) && total + v <= 3) {
      bonus[a] = v;
      total += v;
    }
  }
  const sizeIn = raw.size;

  return {
    name: text(raw.name),
    species: ref(raw.species),
    lineage: ref(raw.lineage),
    size: sizeIn === "S" || sizeIn === "M" || sizeIn === "L" ? sizeIn : null,
    speciesSkills: list(raw.speciesSkills),
    background: ref(raw.background),
    bonus,
    bgFeat: ref(raw.bgFeat),
    klass: ref(raw.klass),
    subclass: ref(raw.subclass),
    classSkills: list(raw.classSkills),
    method,
    base,
    missing: list(raw.missing, 20),
  };
}

/** Quita las referencias de libros que no están en `books`; devuelve el borrador limpio y lo que se quitó. */
export function restrictDraftToBooks(draft: AssistantDraft, books: string[]): { draft: AssistantDraft; removed: string[] } {
  const allowed = new Set(books);
  const removed: string[] = [];
  const keep = (label: string, r: Ref | null) => {
    if (r && !allowed.has(r.book)) {
      removed.push(label);
      return null;
    }
    return r;
  };
  return {
    draft: {
      ...draft,
      species: keep("especie", draft.species),
      lineage: keep("legado", draft.lineage),
      background: keep("trasfondo", draft.background),
      bgFeat: keep("dote de origen", draft.bgFeat),
      klass: keep("clase", draft.klass),
      subclass: keep("subclase", draft.subclass),
    },
    removed,
  };
}

/** Hoja provisional de nivel 1 a partir del borrador (lo mismo que la ficha lateral del creador, sin equipo). */
export function draftPreviewSheet(d: AssistantDraft): Dnd2024Sheet {
  const none = { ref: { book: "", key: "" }, name: "" };
  const fill = d.method === "pointBuy" ? 8 : 10;
  return {
    version: 1,
    species: d.species ? { ref: d.species, name: "" } : none,
    lineage: d.lineage ? { ref: d.lineage, name: "" } : null,
    background: {
      ...(d.background ? { ref: d.background, name: "" } : none),
      abilities: d.bonus as Partial<Record<Ability, 1 | 2>>,
      equipment: "",
      ...(d.bgFeat ? { feat: d.bgFeat } : {}),
    },
    classes: d.klass
      ? [{
        ref: d.klass, name: "", level: 1, subclass: d.subclass ? { ref: d.subclass, name: "" } : null,
        skills: d.classSkills, equipment: "",
      }]
      : [],
    abilityMethod: d.method,
    baseAbilities: Object.fromEntries(ABILITIES.map((a) => [a, d.base[a] ?? fill])) as Record<Ability, number>,
    rolls: null,
    speciesChoices: { skills: d.speciesSkills, size: d.size },
    alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
    hp: { max: null, current: null, temp: 0 },
  };
}
