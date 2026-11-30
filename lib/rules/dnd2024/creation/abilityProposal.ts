/* Propuesta de características del Asistente de Rol en el creador (acción de la imagen 106 de la propuesta).

   Es determinista: la matriz estándar (15, 14, 13, 12, 10, 8) repartida por prioridad según la clase elegida
   (característica principal, Constitución, la otra salvación de la clase, Destreza y el resto). Vale tanto para la
   matriz estándar como para la compra de puntos (cuesta exactamente 27). No se aplica sola: el panel la enseña, el
   usuario la confirma y solo cambia el formulario del borrador; al guardar, el servidor vuelve a validarlo todo. */

import { ABILITIES, type Ability } from "@/lib/rules/types";
import { POINT_BUY_TOTAL, STANDARD_ARRAY, pointBuyCost } from "./abilities";

export type AbilityMethodWithProposal = "standard" | "pointBuy";
export type AbilityProposal = {
  method: AbilityMethodWithProposal;
  base: Record<Ability, number>;
  /** Características en orden de prioridad (las dos primeras se destacan). */
  priority: Ability[];
  className: string;
};

// Tras la principal y Constitución: Destreza (CA e iniciativa), Sabiduría (salvaciones frecuentes) y el resto
const FALLBACK: Ability[] = ["dex", "wis", "str", "int", "cha"];

/** Orden de prioridad de las características para una clase. */
export function abilityPriority(primary: Ability[], saves: Ability[]): Ability[] {
  const order = [...primary.slice(0, 1), "con" as Ability, ...primary.slice(1), ...saves, ...FALLBACK];
  return [...new Set(order.filter((a) => (ABILITIES as readonly string[]).includes(a)))].concat(
    ABILITIES.filter((a) => !order.includes(a)),
  ).slice(0, 6);
}

/** Propuesta para la clase, o null si el método de generación no es la matriz estándar ni la compra de puntos. */
export function proposeAbilities(
  klass: { name: string; primaryAbility: Ability[]; saves: Ability[] },
  method: string,
): AbilityProposal | null {
  if (method !== "standard" && method !== "pointBuy") return null;
  const priority = abilityPriority(klass.primaryAbility ?? [], klass.saves ?? []);
  const base = Object.fromEntries(priority.map((a, i) => [a, STANDARD_ARRAY[i]])) as Record<Ability, number>;
  return { method, base, priority, className: klass.name };
}

/** Comprueba en el navegador que una propuesta recibida es una distribución válida para su método. */
export function validProposal(p: unknown): p is AbilityProposal {
  if (!p || typeof p !== "object") return false;
  const { method, base } = p as AbilityProposal;
  if ((method !== "standard" && method !== "pointBuy") || !base || typeof base !== "object") return false;
  const values = ABILITIES.map((a) => base[a]);
  if (values.some((v) => typeof v !== "number" || !Number.isInteger(v))) return false;
  if (method === "standard") return [...values].sort((x, y) => y - x).join() === STANDARD_ARRAY.join();
  return pointBuyCost(base) <= POINT_BUY_TOTAL;
}

/** Pregunta que pide repartir las características (y no, por ejemplo, qué es una característica). */
export function asksForAbilities(question: string): boolean {
  const q = question.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  return /\b(repart\w*|distribu\w*|asign\w*|reparto|puntuaciones)\b/.test(q) && /\b(caracteristicas?|puntuaciones|atributos|stats)\b/.test(q);
}
