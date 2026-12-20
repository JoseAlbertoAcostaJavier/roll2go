// Filas de la página Estados de Sistemas: los estados y enfermedades del catálogo y los efectos de rasgos y conjuros. Solo para
// el servidor (los nombres de clase y los resúmenes cargan `es.json`).
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { STATUS_EFFECTS, type EffectTone } from "@/lib/rules/dnd2024/catalog/statusEffects";
import { CONDITION_RULES } from "@/lib/rules/dnd2024/sheet/conditions";
import { CONDITION_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { spellClassNames, spellSummary } from "@/lib/rules/dnd2024/spells/spellText";
import type { SpellData } from "@/lib/rules/types";

export type StatusRow = {
  key: string;
  /** «Cegado», «Bárbaro: Furia», «Bendición». */
  name: string;
  /** Otros nombres por los que se busca: el original y el de la ficha («Agotamiento»). */
  aliases: string[];
  type: "Estado" | "Enfermedad" | "Rasgo" | "Conjuro";
  tone: EffectTone;
  icon: { kind: "condition" | "class" | "school"; id: string };
  book: string;
  /** De las Reglas básicas (SRD 5.2.1). */
  basic: boolean;
  summary: string;
  description: string;
  translated: boolean;
};

const EXHAUSTION = "Se acumula por niveles: cada uno resta 2 a tus pruebas con d20 y 5 pies a tu velocidad. Con 6 niveles, mueres. Un descanso largo quita 1.";

const base = (e: CatalogEntry) => ({
  key: `${e.ref.book}:${e.ref.key}`, book: e.bookName, basic: e.srd52,
  description: e.descriptionEs || e.description, translated: !!e.descriptionEs,
});

function conditionRow(e: CatalogEntry): StatusRow {
  const id = e.ref.key.replace(/^condition:/, "").split("|")[0];
  const disease = (e.data as { type?: string } | null)?.type === "disease";
  const name = e.nameEs ?? e.name;
  const b = base(e);
  return {
    ...b, name, aliases: [e.name, disease ? "" : (CONDITION_NAMES[id] ?? "")].filter((a) => a && a !== name),
    type: disease ? "Enfermedad" : "Estado",
    tone: id === "invisible" ? "advantage" : "disadvantage",
    // Las enfermedades no tienen icono propio
    icon: { kind: "condition", id: disease ? "poisoned" : id },
    summary: id === "exhaustion" ? EXHAUSTION : (CONDITION_RULES[id] ?? spellSummary(b.description)),
  };
}

/** `conditions`: entradas `condition`; `sources`: las entradas de `STATUS_EFFECTS` (las que falten se omiten). Por nombre. */
export function statusRows(conditions: CatalogEntry[], sources: CatalogEntry[]): StatusRow[] {
  const byKey = new Map(sources.map((e) => [e.ref.key, e]));
  const effects = STATUS_EFFECTS.flatMap((s): StatusRow[] => {
    const e = byKey.get(s.key);
    if (!e) return [];
    const name = e.nameEs ?? e.name;
    const row = { ...base(e), tone: s.tone, summary: s.summary, aliases: [e.name].filter((a) => a !== name) };
    return [s.classId
      ? { ...row, name: `${spellClassNames([s.classId])[0]}: ${name}`, type: "Rasgo", icon: { kind: "class", id: s.classId } }
      : { ...row, name, type: "Conjuro", icon: { kind: "school", id: (e.data as SpellData).school } }];
  });
  return [...conditions.map(conditionRow), ...effects].sort((a, b) => a.name.localeCompare(b.name, "es"));
}
