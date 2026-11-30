import "server-only";
import { CONDITION_NAMES } from "@/lib/rules/dnd2024/sheet/labels";

/* Glosario de reglas para el Asistente de Rol: los términos que el modelo tiende a dejar en inglés o a traducir a su
   manera, con el nombre que usa Roll2Go (el del Manual del Jugador 2024 en español y el de la ficha). Así la respuesta
   habla igual que la interfaz (auditoría UI/UX 30-11, ASIS-12). Módulo de servidor: va en el prompt. */
export const RULES_TERMS: [en: string, es: string][] = [
  ["advantage / disadvantage", "ventaja / desventaja"],
  ["ability check", "prueba de característica"],
  ["saving throw", "tirada de salvación"],
  ["attack roll", "tirada de ataque"],
  ["Armor Class (AC)", "Clase de Armadura (CA)"],
  ["hit points (HP)", "puntos de golpe (PG)"],
  ["temporary hit points", "puntos de golpe temporales"],
  ["Hit Dice", "dados de golpe"],
  ["proficiency bonus", "bonificador por competencia"],
  ["Difficulty Class (DC)", "clase de dificultad (CD)"],
  ["critical hit", "golpe crítico"],
  ["initiative", "iniciativa"],
  ["Bonus Action", "acción adicional"],
  ["Reaction", "reacción"],
  ["Opportunity Attack", "ataque de oportunidad"],
  ["short rest / long rest", "descanso corto / descanso largo"],
  ["cantrip", "truco"],
  ["spell slot", "espacio de conjuro"],
  ["spellcasting ability", "aptitud mágica"],
  ["Concentration", "concentración"],
  ["Heroic Inspiration", "inspiración heroica"],
  ["Weapon Mastery", "maestría con armas"],
  ["Origin feat / General feat", "dote de origen / dote general"],
  ["Epic Boon", "don épico"],
  ["species / lineage", "especie / linaje"],
  ["background", "trasfondo"],
  ["subclass", "subclase"],
  ["Speed", "velocidad"],
  ["Darkvision", "visión en la oscuridad"],
  ["Dungeon Master (DM)", "director de juego (DM)"],
];

/** Bloque del prompt: términos de reglas y estados, «inglés → español». */
export function glossaryPrompt(): string {
  const terms = RULES_TERMS.map(([en, es]) => `${en} → ${es}`).join("; ");
  const conditions = Object.entries(CONDITION_NAMES)
    .filter(([en]) => en !== "disease")
    .map(([en, es]) => `${en} → ${es.toLowerCase()}`)
    .join("; ");
  return `Glosario (escribe siempre la forma en español): ${terms}.\nEstados: ${conditions}.`;
}
