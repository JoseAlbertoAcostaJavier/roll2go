// Pestañas de la elección de conjuros (crear personaje y subir de nivel): trucos y conjuros de nivel 1 o más en vistas
// separadas, cada una con su contador. Módulo puro.

export type SpellTabId = "cantrips" | "spells";

export type SpellTab = {
  id: SpellTabId;
  label: string;
  /** Para pantallas estrechas («Conjuros» en lugar de «Conjuros de nivel 1»). */
  short: string;
  /** Elegidos y cuántos se piden (0 si en esta vista no se elige nada nuevo: solo se consulta o se sustituye). */
  picked: number;
  count: number;
  done: boolean;
};

const levelsText = (max: number) => (max <= 1 ? "de nivel 1" : `de nivel 1–${max}`);

/**
 * Las vistas de la lista: una por cada tipo que tiene conjuros (`levels`: niveles presentes en la lista). Con un solo
 * tipo no hay pestañas (se devuelve una sola vista).
 */
export function spellTabs(input: {
  levels: number[];
  counts: { cantrips: number; spells: number };
  picked: { cantrips: number; spells: number };
  maxLevel: number;
}): SpellTab[] {
  const { levels, counts, picked, maxLevel } = input;
  const tabs: SpellTab[] = [];
  if (levels.some((l) => l === 0) || counts.cantrips > 0)
    tabs.push({
      id: "cantrips", label: "Trucos", short: "Trucos", picked: picked.cantrips, count: counts.cantrips,
      done: picked.cantrips >= counts.cantrips,
    });
  if (levels.some((l) => l >= 1) || counts.spells > 0)
    tabs.push({
      id: "spells", label: `Conjuros ${levelsText(maxLevel)}`, short: "Conjuros", picked: picked.spells, count: counts.spells,
      done: picked.spells >= counts.spells,
    });
  return tabs;
}

/** La vista con la que se empieza: la primera en la que aún falta elegir (si no, la primera). */
export const initialSpellTab = (tabs: SpellTab[]): SpellTabId | null =>
  (tabs.find((t) => t.count > 0 && !t.done) ?? tabs[0])?.id ?? null;

/** Si un conjuro de ese nivel va en la vista. */
export const inSpellTab = (level: number, tab: SpellTabId | null) =>
  tab === null || (tab === "cantrips" ? level === 0 : level >= 1);
