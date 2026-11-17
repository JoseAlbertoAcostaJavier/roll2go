// Textos del asistente de subir de nivel que salen de las elecciones: la etiqueta corta de la barra de pasos, qué rasgo
// pide una elección y cómo cambian los PG. Módulo puro.
import type { PendingChoice } from "./pendingChoices";
import { featNameOfLabel } from "../spells/featSpells";
import { currentHpAfter } from "./levelOps";

// Quita lo que va entre paréntesis al final («Iniciado en la magia (mago)» → «Iniciado en la magia»)
const withoutParens = (s: string) => s.replace(/\s*\([^)]*\)\s*$/, "").trim() || s;

/**
 * Etiqueta corta de una elección en la barra de pasos (una línea); el título completo del paso sigue siendo `label`.
 * «Conjuros de Iniciado en la magia (mago)» → «Iniciado en la magia».
 */
export function stepShortLabel(p: Pick<PendingChoice, "type" | "label">): string {
  switch (p.type) {
    case "asi": return "Mejora";
    case "spells": return "Conjuros";
    case "skills": return "Habilidades";
    case "expertise": return "Pericia";
    case "weaponMastery": return "Maestrías";
    case "languages": return "Idiomas";
    case "featSpells": return withoutParens(featNameOfLabel(p.label));
    default: return withoutParens(p.label);
  }
}

/** Título completo del paso de una elección: el de la elección, sin el punto final («…: elige 1 idioma.»). */
export const stepTitle = (p: Pick<PendingChoice, "label">) => p.label.replace(/\.$/, "");

/**
 * La elección que pide un rasgo nuevo del nivel, si pide alguna: la que lleva su clave como `source` (mejora de
 * característica, opciones del rasgo, conjuros de rasgo) o, en el rasgo «… Subclass», la de la subclase.
 */
export function featureChoiceOf(featureKey: string, pending: PendingChoice[]): PendingChoice | undefined {
  const bare = featureKey.slice(featureKey.indexOf(":") + 1).toLowerCase();
  return pending.find((p) => p.source === featureKey)
    ?? (/^[^|]* subclass\|/.test(bare) ? pending.find((p) => p.type === "subclass") : undefined);
}

/**
 * Cómo cambian los PG actuales al subir (la regla de `applyLevel`): si estaban al máximo, suben al nuevo máximo; si no,
 * no cambian.
 */
export function hpCurrentChange(current: number | null | undefined, maxBefore: number, maxAfter: number) {
  const before = current ?? maxBefore;
  const after = currentHpAfter(current, maxBefore, maxAfter);
  return {
    before,
    after,
    text: before >= maxBefore
      ? `Tus PG actuales están al máximo (${before}), así que suben al nuevo máximo: ${after}.`
      : `Tus PG actuales (${before}) no cambian: solo suben solos si estaban al máximo. Se recuperan al descansar.`,
  };
}
