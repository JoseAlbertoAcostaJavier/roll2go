// Velocidad en pies con su desglose: la de la especie o el legado y los bonificadores de clase y dotes.
import { makeBreakdown, type Breakdown, type Part } from "./breakdown";

// La dote Veloz, el Don de velocidad, el Movimiento rápido del Bárbaro (sin armadura pesada), el Vagabundeo del
// Explorador (sin armadura pesada), el Aura de presteza del Juramento de gloria y el Movimiento sin armadura del Monje
// (sin armadura ni escudo)
const SPEEDY_BONUS = 10;
const BOON_OF_SPEED_BONUS = 30;
const ROVING_LEVEL = 6;
const ROVING_BONUS = 10;
const ALACRITY_BONUS = 10;
const FAST_MOVEMENT_LEVEL = 5;
const FAST_MOVEMENT_BONUS = 10;
const UNARMORED_MOVEMENT_LEVEL = 2;
// Progresión del Manual si el catálogo no trae la tabla de clase: 2–5 → 10, 6–9 → 15… 18–20 → 30
const unarmoredMovementFallback = (level: number) => 10 + 5 * Math.floor((level - 2) / 4);

/** Velocidad en pies: la de la especie o el legado y los bonificadores de clase y dotes. */
export function speedBreakdown(input: {
  base: number;
  baseLabel: string;
  barbarianLevel: number;
  monkLevel: number;
  rangerLevel: number;
  /** Aura de presteza (Juramento de gloria, Paladín 7). */
  auraOfAlacrity: boolean;
  /** Valor de la columna «Movimiento sin armadura» de la tabla del Monje a su nivel («+15 pies»), si existe. */
  monkColumn: string | null;
  heavyArmor: boolean;
  anyArmor: boolean;
  shield: boolean;
  speedy: boolean;
  boonOfSpeed: boolean;
}): Breakdown {
  const parts: Part[] = [{ label: input.baseLabel, value: input.base }];
  if (input.barbarianLevel >= FAST_MOVEMENT_LEVEL && !input.heavyArmor) {
    parts.push({ label: "Movimiento rápido", value: FAST_MOVEMENT_BONUS });
  }
  if (input.rangerLevel >= ROVING_LEVEL && !input.heavyArmor) parts.push({ label: "Vagabundeo", value: ROVING_BONUS });
  if (input.auraOfAlacrity) parts.push({ label: "Aura de presteza", value: ALACRITY_BONUS });
  if (input.monkLevel >= UNARMORED_MOVEMENT_LEVEL && !input.anyArmor && !input.shield) {
    const feet = input.monkColumn?.match(/\d+/);
    parts.push({
      label: "Movimiento sin armadura", value: feet ? Number(feet[0]) : unarmoredMovementFallback(input.monkLevel),
    });
  }
  if (input.speedy) parts.push({ label: "Dote: Veloz", value: SPEEDY_BONUS });
  if (input.boonOfSpeed) parts.push({ label: "Don épico: Don de velocidad", value: BOON_OF_SPEED_BONUS });
  return makeBreakdown(parts);
}
