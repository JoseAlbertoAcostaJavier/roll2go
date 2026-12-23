// Compendio en memoria para las pruebas del módulo: lo mínimo de cada documento de dnd5e.
import { memoryLibrary } from "@/foundry-module/src/match/library";
import type { CompendiumDoc, Rec } from "@/foundry-module/src/types";

const uuid = (pack: string, id: string) => `Compendium.${pack}.Item.${id}`;

/** `grants`: `{ nivel: [ids] }` de documentos del mismo compendio. */
export function doc(pack: string, id: string, type: string, name: string, system: Rec = {}, grants: Record<number, string[]> = {}): CompendiumDoc {
  const advancement = Object.fromEntries(Object.entries(grants).map(([level, ids]) => [`grant${level}`, {
    _id: `grant${level}`, type: "ItemGrant", level: Number(level), configuration: { items: ids.map((i) => ({ uuid: uuid(pack, i) })) }, value: {},
  }]));
  const hitPoints = type === "class" ? { hp: { _id: "hp", type: "HitPoints", configuration: {}, value: {} } } : {};
  return {
    uuid: uuid(pack, id),
    source: {
      _id: id, name, type, img: `icons/${id}.webp`, effects: [],
      system: {
        identifier: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), source: { rules: "2024" }, description: { value: "<p>SRD</p>" },
        advancement: { ...hitPoints, ...advancement }, ...system,
      },
    },
  };
}

const C = "dnd5e.classes24", O = "dnd5e.origins24";
const feature = (id: string, name: string, system: Rec = {}) => doc(C, id, "feat", name, { type: { value: "class", subtype: "" }, ...system });
const trait = (id: string, name: string, system: Rec = {}) => doc(O, id, "feat", name, { type: { value: "race", subtype: "" }, ...system });

export const DOCS: CompendiumDoc[] = [
  doc(C, "barbarian", "class", "Barbarian", {}, { 1: ["brbRage", "brbUnarmored"], 5: ["brbExtra"] }),
  doc(C, "fighter", "class", "Fighter", {}, { 1: ["ftrSecond"], 5: ["ftrExtra"] }),
  doc(C, "monk", "class", "Monk", {}, { 1: ["mnkUnarmored"] }),
  doc(C, "wizard", "class", "Wizard", {}, { 1: ["wizArcane"] }),
  doc(C, "cleric", "class", "Cleric"),
  doc(C, "champion", "subclass", "Champion", { classIdentifier: "fighter" }, { 3: ["chaCritical"] }),
  feature("brbRage", "Rage", { uses: { max: "@scale.barbarian.rages", spent: 0 } }), feature("brbUnarmored", "Unarmored Defense"), feature("brbExtra", "Extra Attack"),
  feature("ftrSecond", "Second Wind"), feature("ftrExtra", "Extra Attack"), feature("mnkUnarmored", "Unarmored Defense"),
  feature("wizArcane", "Arcane Recovery", { uses: { max: "1", spent: 0, recovery: [] } }), feature("chaCritical", "Improved Critical"),
  feature("clcProtector", "Divine Order: Protector"), feature("warStep", "Ascendant Step"),
  doc(O, "dwarf", "race", "Dwarf", {}, { 0: ["dwfTough", "dwfResilience"] }),
  doc(O, "elf", "race", "Elf", {}, { 0: ["elfTrance"] }),
  doc(O, "goliath", "race", "Goliath", {}, { 0: ["golBuild"], 5: ["golLarge"] }),
  trait("dwfTough", "Dwarven Toughness"), trait("dwfResilience", "Dwarven Resilience"), trait("elfTrance", "Trance"), trait("elfDrow", "Drow"),
  doc(O, "dragonborn", "race", "Dragonborn", {}, { 0: ["drgBreath"] }),
  trait("drgBreath", "Breath Weapon", { uses: { max: "@prof", spent: 0 }, activities: { a: { type: "utility" } } }),
  trait("golBuild", "Powerful Build"), trait("golLarge", "Large Form"), trait("drgBlack", "Black Dragon Ancestor"),
  doc(O, "acolyte", "background", "Acolyte"),
  doc("dnd5e.feats24", "initiate", "feat", "Magic Initiate", { type: { value: "feat", subtype: "origin" } }),
  doc("dnd5e.spells24", "arcaneHand", "spell", "Arcane Hand"), doc("dnd5e.spells24", "shield", "spell", "Shield", { activities: { a: { type: "utility" } } }),
  doc("dnd5e.spells24", "fireballOld", "spell", "Fireball", { source: { rules: "2014" } }),
  doc("dnd5e.equipment24", "greataxe", "weapon", "Greataxe", { quantity: 1, activities: { a: { type: "attack" } } }),
  doc("dnd5e.equipment24", "arrows", "consumable", "Arrows", { quantity: 20 }),
  doc("dnd5e.equipment24", "backpack", "container", "Backpack", { quantity: 1 }),
];

export const library = memoryLibrary(DOCS);
