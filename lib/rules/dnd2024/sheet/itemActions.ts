// Acciones que da llevar un objeto en el inventario: tocar una campana, verter aceite, beber una poción. Se deducen del texto
// del propio objeto, para que valga con cualquier libro. Módulo puro.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ItemData } from "@/lib/rules/types";
import { refKey } from "./equipmentRefs";
import { isConsumable, itemUses } from "./itemUse";
import type { InventoryItem } from "./sheet";

/** Lo que se va gastando al usarlo: usos o cargas (entre todas las unidades) o, si se consume entero, las unidades. */
export type ItemCounter = { kind: "uses" | "charges"; left: number; max: number } | { kind: "quantity"; left: number; max: null };

export type ItemAction = {
  key: string;
  lineId: string;
  name: string;
  group: "action" | "bonus";
  /** Frase del objeto que explica su uso. */
  details: string;
  /** Dados de curación, si el objeto cura. */
  healing: string | null;
  counter: ItemCounter | null;
};

const POTION_TYPE = "P";
const UTILIZE = /utilize action|acci[oó]n de (?:usar|utilizar)/i;
// Los objetos mágicos se activan con la acción de Magia
const MAGIC = /magic action|acci[oó]n de magia/i;
const BONUS = /bonus action|acci[oó]n adicional/i;
const HEALING = /(?:regains?|recupera(?:s|n|r|rás|rán|rá)?)\s+(\d+d\d+(?:\s*\+\s*\d+)?)\s+(?:hit points|puntos de golpe)/i;

// Verbo propio de los objetos que el jugador reconoce por lo que hacen; el resto, «Usar»
const VERBS: [RegExp, string][] = [[/\b(?:oil|aceite)\b/i, "Verter"], [/\b(?:bell|campana)\b/i, "Tocar"]];
const verbOf = (name: string) => VERBS.find(([re]) => re.test(name))?.[1] ?? "Usar";

const plain = (text: string) => text.replace(/\[[^\]]*\]/g, "").replace(/\s+/g, " ").trim();
const sentences = (text: string) => text.split(/(?<=[.!?])\s+/);

function counterOf(line: InventoryItem, entry: CatalogEntry): ItemCounter | null {
  const uses = itemUses(entry);
  if (uses) {
    const max = uses.max * line.quantity;
    return { kind: uses.kind, left: Math.max(0, max - (line.used ?? 0)), max };
  }
  return isConsumable(entry.data as ItemData, line.ref?.key ?? "") ? { kind: "quantity", left: line.quantity, max: null } : null;
}

/** Una acción por línea del inventario que explique cómo se usa; las armas y armaduras van por su lado. */
export function itemActions(items: InventoryItem[], entries: Map<string, CatalogEntry>): ItemAction[] {
  return items.flatMap((line): ItemAction[] => {
    const entry = line.ref ? entries.get(refKey(line.ref)) : undefined;
    const data = entry?.data as ItemData | undefined;
    if (!entry || !data || data.weapon || data.armor || line.quantity < 1) return [];
    const text = plain(entry.descriptionEs || entry.description);
    const parts = sentences(text);
    const healing = HEALING.exec(text)?.[1].replace(/\s+/g, "") ?? null;
    const base = { key: `item:${line.id}`, lineId: line.id, healing, counter: counterOf(line, entry) };
    // Las pociones se beben con una acción adicional (reglas de 2024), lo diga o no su texto
    if (data.type === POTION_TYPE) {
      const details = parts.find((s) => BONUS.test(s)) ?? parts.find((s) => HEALING.test(s)) ?? parts[0] ?? "";
      const verb = /\b(?:oil|aceite)\b/i.test(line.name) ? "Aplicar" : "Beber";
      return [{ ...base, name: `${verb} ${line.name}`, group: "bonus", details }];
    }
    const bonus = parts.find((s) => BONUS.test(s));
    const utilize = parts.find((s) => UTILIZE.test(s)) ?? (data.rarity ? parts.find((s) => MAGIC.test(s)) : undefined);
    if (bonus) return [{ ...base, name: `${verbOf(line.name)} ${line.name}`, group: "bonus", details: bonus }];
    if (utilize) return [{ ...base, name: `${verbOf(line.name)} ${line.name}`, group: "action", details: utilize }];
    return [];
  });
}
