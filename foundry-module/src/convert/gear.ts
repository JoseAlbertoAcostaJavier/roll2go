// Inventario → objetos de dnd5e.
import { ABILITIES, type ItemBonuses, type ItemData } from "@/lib/rules/types";
import type { ExportCatalog, ExportItem } from "@/lib/shared/foundryExport";
import { bundleSize } from "../match/aliases";
import type { CompendiumDoc, Converted, ItemSource, Rec } from "../types";
import { baseItem, damagePart } from "./base";
import { applyBonus } from "./bonus";
import { asList, importFlags, isRec, MODULE_ID, plainToHtml, slug, type Ctx } from "./context";
import { PLACEHOLDER } from "./icons";
import { DAMAGE_CODES, toolId, WEAPON_PROPERTIES, weaponId } from "./ids";
import { makeEffect } from "./mechanics";

const pounds = (value: unknown) => ({ value: typeof value === "number" ? value : 0, units: "lb" });
/** De piezas de cobre a la moneda mayor que dé un número entero. */
function price(copper: unknown): Rec {
  const value = typeof copper === "number" ? copper : 0;
  return value % 100 === 0 ? { value: value / 100, denomination: "gp" } : value % 10 === 0 ? { value: value / 10, denomination: "sp" } : { value, denomination: "cp" };
}

function weapon(d: ItemData, key: string, ctx: Ctx): { type: string; system: Rec } {
  const w = d.weapon!;
  const ranged = d.type === "R";
  const [normal, long] = String(w.range ?? "").split("/").map(Number);
  const base = damagePart(String(w.damage ?? ""), DAMAGE_CODES[String(w.damageType)]);
  const id = ctx.makeId();
  const magical = d.bonuses?.attack ?? d.bonuses?.damage;
  return {
    type: "weapon",
    system: {
      type: { value: `${w.category === "martial" ? "martial" : "simple"}${ranged ? "R" : "M"}`, baseItem: d.rarity ? "" : weaponId(key) },
      ...(base ? { damage: { base } } : {}), ...(normal ? { range: { value: normal, long: long || null, units: "ft" } } : {}),
      ...(typeof w.mastery === "string" && w.mastery ? { mastery: w.mastery.split("|")[0].toLowerCase() } : {}), ...(magical ? { magicalBonus: magical } : {}),
      activities: { [id]: { _id: id, type: "attack", activation: { type: "action", value: 1 }, attack: { type: { value: ranged ? "ranged" : "melee", classification: "weapon" } }, damage: { includeBase: true, parts: [] } } },
    },
  };
}

function kindOf(d: ItemData, source: ExportCatalog, ctx: Ctx): { type: string; system: Rec } {
  if (d.weapon) return weapon(d, source.key, ctx);
  if (d.armor) {
    const { ac, dexCap, category } = d.armor;
    return { type: "equipment", system: { type: { value: category }, armor: { value: ac, dex: dexCap } } };
  }
  if (d.container) {
    const { weight, volume } = d.container;
    return { type: "container", system: { capacity: { ...(weight === null ? {} : { weight: pounds(weight) }), ...(volume === null ? {} : { volume: { value: volume, units: "cubicFoot" } }) } } };
  }
  const tool = toolId(source.name);
  if (tool) return { type: "tool", system: { type: { value: "", baseItem: tool } } };
  if (d.type === "P" || d.type === "SC") return { type: "consumable", system: { type: { value: d.type === "P" ? "potion" : "scroll" } } };
  return d.bonuses || d.attunement || ["RG", "RD", "WD", "SCF"].includes(d.type)
    ? { type: "equipment", system: { type: { value: "trinket" } } }
    : { type: "loot", system: { type: { value: "gear" } } };
}

// Bonificadores de un objeto mágico que no está en los compendios
function bonusChanges(b: ItemBonuses): Rec[] {
  const change = (key: string, value: number | undefined, type = "add") => (value ? [{ key, type, phase: "initial", value }] : []);
  return [
    ...change("system.attributes.ac.bonus", b.ac), ...change("system.bonuses.abilities.save", b.saves),
    ...change("system.bonuses.msak.attack", b.spellAttack), ...change("system.bonuses.rsak.attack", b.spellAttack), ...change("system.bonuses.spell.dc", b.spellDc),
    ...ABILITIES.flatMap((a) => [
      ...change(`system.abilities.${a}.value`, b.addScores?.[a]), ...change(`system.abilities.${a}.value`, b.setScores?.[a], "upgrade"),
    ]),
    ...change("system.attributes.movement.walk", b.walk, "upgrade"),
  ];
}

function fromData(item: ItemSource, d: ItemData, source: ExportCatalog, ctx: Ctx): void {
  const kind = kindOf(d, source, ctx);
  item.type = kind.type;
  const properties = [
    ...asList(d.weapon?.properties).flatMap((p) => WEAPON_PROPERTIES[String(p).split("|")[0]] ?? []),
    ...(d.armor?.stealthDisadvantage ? ["stealthDisadvantage"] : []), ...(d.container?.weightless ? ["weightlessContents"] : []), ...(d.rarity ? ["mgc"] : []),
  ];
  Object.assign(item.system, kind.system, {
    weight: pounds(d.weight), price: price(d.value), properties: [...new Set(properties)],
    ...(d.rarity ? { rarity: d.rarity === "very rare" ? "veryRare" : d.rarity } : {}), ...(d.attunement ? { attunement: "required" } : {}),
  });
  const changes = d.bonuses ? bonusChanges(d.bonuses) : [];
  if (changes.length) item.effects = [makeEffect(ctx, item.name, changes)];
}

export function inventoryItem(line: ExportItem, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource> {
  const { entry } = line;
  const item: ItemSource = entry ? baseItem(line.instanceId, entry, match, "loot", ctx) : {
    _id: ctx.itemIds.get(line.instanceId) ?? ctx.makeId(), name: line.name, type: line.equippable ? "equipment" : "loot", img: PLACEHOLDER, effects: [],
    system: {
      description: { value: plainToHtml(line.notes) }, identifier: slug(line.name), weight: pounds(line.weight),
      type: { value: line.equippable ? "trinket" : "gear" },
    },
    flags: importFlags(line.instanceId, null, ctx),
  };
  if (entry && !match && isRec(entry.data)) fromData(item, entry.data as unknown as ItemData, entry, ctx);
  if (entry && line.bonus) {
    // La munición que no está en los compendios llega como un objeto cualquiera, que no admite bonificador
    if (item.type === "loot" && isRec(entry.data) && ["A", "AF"].includes(String(entry.data.type))) {
      item.type = "consumable";
      item.system.type = { value: "ammo" };
    }
    item.name = `${item.name} +${line.bonus}`;
    item.system = applyBonus(item.type, item.system, line.bonus);
    item.flags = { ...item.flags, [MODULE_ID]: { ...(item.flags?.[MODULE_ID] as Rec), bonus: line.bonus } };
  }
  if (entry && line.notes.trim()) {
    const description = isRec(item.system.description) ? item.system.description : {};
    item.system.description = { ...description, value: `${String(description.value ?? "")}${plainToHtml(line.notes)}` };
  }
  item.system.quantity = line.quantity * (entry ? bundleSize(entry.name) : 1);
  item.system.container = line.container ? (ctx.itemIds.get(line.container) ?? null) : null;
  if (item.type !== "loot") Object.assign(item.system, { equipped: line.equipped, attuned: line.attuned });
  if (line.uses) {
    const own = isRec(item.system.uses) && item.system.uses.max ? item.system.uses : null;
    item.system.uses = { ...(own ?? { max: String(line.uses.max), recovery: line.uses.kind === "charges" ? [{ period: "dawn", type: "recoverAll" }] : [] }), spent: line.uses.used };
  }
  return { value: item, missing: entry && !entry.data && !match ? ["textOnly"] : [] };
}
