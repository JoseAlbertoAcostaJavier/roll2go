import type { Ability } from "@/lib/rules/types";
import { CONDITION_NAMES } from "./labels";

/** Tipo de una tirada de d20 de la ficha. Sin tipo (daño, curación) los estados no la afectan. */
export type RollKind = "attack" | "check" | "initiative" | `save:${Ability}`;
export type RollMode = "normal" | "advantage" | "disadvantage";
export type RollEffect = { advantage: string[]; disadvantage: string[] };

// Efecto de cada estado en tus propias tiradas (reglas 2024). La iniciativa es una prueba de Destreza, así que hereda lo
// de las pruebas. Asustado depende de ver a la fuente del miedo: se aplica igual, porque es lo habitual en la mesa.
// Agotamiento resta al d20 en vez de dar desventaja y no se trata aquí.
const EFFECTS: Record<string, { advantage?: RollKind[]; disadvantage?: (RollKind | "check")[] }> = {
  blinded: { disadvantage: ["attack"] },
  frightened: { disadvantage: ["attack", "check"] },
  invisible: { advantage: ["attack", "initiative"] },
  poisoned: { disadvantage: ["attack", "check"] },
  prone: { disadvantage: ["attack"] },
  restrained: { disadvantage: ["attack", "save:dex"] },
};

const applies = (kinds: readonly string[] | undefined, kind: RollKind) =>
  !!kinds && (kinds.includes(kind) || (kind === "initiative" && kinds.includes("check")));

/** Estados activos que dan ventaja o desventaja a una tirada, por su nombre en español. */
export function conditionRollEffect(conditions: string[], kind: RollKind | undefined): RollEffect {
  const effect: RollEffect = { advantage: [], disadvantage: [] };
  if (!kind) return effect;
  for (const c of conditions) {
    const e = EFFECTS[c];
    if (!e) continue;
    const name = CONDITION_NAMES[c] ?? c;
    if (applies(e.advantage, kind)) effect.advantage.push(name);
    if (applies(e.disadvantage, kind)) effect.disadvantage.push(name);
  }
  return effect;
}

const KIND_TEXT: Record<string, string> = {
  attack: "ataques", check: "pruebas", initiative: "iniciativa", "save:dex": "salvaciones de Destreza",
};

/** Resumen para el aviso junto al modo de tirada: «Derribado: desventaja en ataques». */
export function conditionRollSummary(conditions: string[]): string[] {
  return conditions.flatMap((c) => {
    const e = EFFECTS[c];
    if (!e) return [];
    const parts = [
      e.disadvantage?.length ? `desventaja en ${e.disadvantage.map((k) => KIND_TEXT[k] ?? k).join(" y ")}` : "",
      e.advantage?.length ? `ventaja en ${e.advantage.map((k) => KIND_TEXT[k] ?? k).join(" e ")}` : "",
    ].filter(Boolean);
    return [`${CONDITION_NAMES[c] ?? c}: ${parts.join("; ")}`];
  });
}

/** Modo final: el elegido por el jugador más el de los estados. Si hay ventaja y desventaja, se anulan (reglas 2024). */
export function resolveRollMode(chosen: RollMode, effect: RollEffect): { mode: RollMode; reasons: string[] } {
  const adv = chosen === "advantage" || effect.advantage.length > 0;
  const dis = chosen === "disadvantage" || effect.disadvantage.length > 0;
  if (adv && dis) return { mode: "normal", reasons: ["se anulan ventaja y desventaja"] };
  if (adv) return { mode: "advantage", reasons: effect.advantage };
  if (dis) return { mode: "disadvantage", reasons: effect.disadvantage };
  return { mode: "normal", reasons: [] };
}

/** Texto de la píldora de efectos que cambian las tiradas: «1 efecto activo», «3 efectos activos». */
export const effectsLabel = (n: number) => `${n} ${n === 1 ? "efecto activo" : "efectos activos"}`;
