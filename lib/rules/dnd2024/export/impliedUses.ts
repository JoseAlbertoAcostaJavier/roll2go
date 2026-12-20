// Usos que el libro solo dice en el texto del rasgo («Once you use this feature, you can't use it again until you finish a Long
// Rest»). La ficha no los cuenta, pero en FoundryVTT la acción los gasta. Solo frases inequívocas, en el texto inglés.
import type { Ability } from "@/lib/rules/types";
import type { ExportUse } from "@/lib/shared/foundryExport";
import { bbcodeToText } from "@/lib/utils/bbcode";

type Stats = { prof: number; mods: Record<Ability, number> };

const REST = "(Short or )?Long Rest";
const ONCE = new RegExp(`(?:Once you [^.]*, you|\\bYou) can['’]t (?:use|do|cast) [^.]*\\bagain until you finish a ${REST}`, "i");
const TIMES = new RegExp(
  `a number of times equal to your (?:(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma) modifier \\(minimum of once\\)|Proficiency Bonus),? and you regain all expended uses when you finish a ${REST}`, "i",
);
const ABILITY: Record<string, Ability> = { strength: "str", dexterity: "dex", constitution: "con", intelligence: "int", wisdom: "wis", charisma: "cha" };

/** `formula`: la de FoundryVTT, para que el máximo suba con el personaje. */
export function impliedUses(description: string, stats: Stats): Pick<ExportUse, "max" | "short"> & { formula: string } | null {
  const text = bbcodeToText(description).replace(/\s+/g, " ");
  const times = TIMES.exec(text);
  if (times) {
    const short = times[2] ? "all" : "none";
    const ability = times[1] ? ABILITY[times[1].toLowerCase()] : null;
    return ability
      ? { max: Math.max(1, stats.mods[ability]), formula: `max(1, @abilities.${ability}.mod)`, short }
      : { max: stats.prof, formula: "@prof", short };
  }
  const once = ONCE.exec(text);
  return once ? { max: 1, formula: "1", short: once[1] ? "all" : "none" } : null;
}
