// Mejora «+1» a «+3» de un arma, armadura, escudo o munición, como la guarda dnd5e. Pura.
import type { Rec } from "../types";
import { asList, isRec } from "./context";

export type Bonus = 1 | 2 | 3;
export const isBonus = (v: unknown): v is Bonus => v === 1 || v === 2 || v === 3;

const RARITIES = ["uncommon", "rare", "veryRare", "legendary"];

/** Los datos de un objeto de tipo `type` con su bonificador, la propiedad «mágico» y su rareza (en dnd5e 6, una lista). */
export function applyBonus(type: string, system: Rec, bonus: Bonus): Rec {
  const worn = type === "equipment";
  // Las armaduras son un grado más raras que lo demás
  const armor = worn && !(isRec(system.type) && system.type.value === "shield");
  return {
    ...system, rarities: [RARITIES[bonus - 1 + (armor ? 1 : 0)]], properties: [...new Set([...asList(system.properties), "mgc"])],
    ...(worn ? { armor: { ...(isRec(system.armor) ? system.armor : {}), magicalBonus: String(bonus) } } : { magicalBonus: String(bonus) }),
  };
}
