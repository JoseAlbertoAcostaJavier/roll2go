// Especie, trasfondo, rasgos, dotes y lo añadido a mano → objetos de dnd5e.
import type { EntryKind, LineageData, SpeciesData } from "@/lib/rules/types";
import type { ExportChoice, ExportCustom, ExportEntry } from "@/lib/shared/foundryExport";
import { normalize } from "../match/aliases";
import type { CompendiumDoc, Converted, ItemSource, Rec } from "../types";
import { applyUses, baseItem, damagePart, usesData } from "./base";
import { asList, importFlags, isRec, plainToHtml, slug, type Ctx } from "./context";
import { convertMechanics } from "./mechanics";

const TYPES: Partial<Record<EntryKind, string>> = { species: "race", background: "background", class: "class", subclass: "subclass" };
const SUBTYPES: Partial<Record<EntryKind, string>> = { feat: "feat", lineage: "race" };

/** Lo que dnd5e guarda en la especie y de ahí lee el personaje. El legado, si cambia la velocidad o la visión, manda. */
export function speciesSystem(species: unknown, lineage: unknown): Rec {
  const s = (isRec(species) ? species : {}) as Partial<SpeciesData>;
  const l = (isRec(lineage) ? lineage : {}) as Partial<LineageData>;
  return {
    movement: { speeds: { walk: l.speed ?? s.speed ?? 30 }, units: "ft" },
    senses: { ranges: { darkvision: Math.max(l.darkvision ?? 0, s.darkvision ?? 0) || null }, units: "ft" },
    type: { value: typeof s.creatureType === "string" ? s.creatureType : "humanoid" },
  };
}

export function entryItem(entry: ExportEntry, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource> {
  const type = TYPES[entry.kind] ?? "feat";
  const item = baseItem(entry.instanceId, entry, match, type, ctx);
  const maxFormula = isRec(entry.foundry) && isRec(entry.foundry.system) ? entry.foundry.system["uses.max"] : undefined;
  // Con varios contadores (una especie), cada uno va a su propio rasgo
  if (entry.uses?.length === 1 && type === "feat") applyUses(item.system, entry.uses[0], maxFormula, ctx);
  if (match) return { value: item, missing: [] };

  if (type === "race") Object.assign(item.system, speciesSystem(entry.data, null));
  if (type !== "feat") return { value: item, missing: [] };
  item.system.type = { value: SUBTYPES[entry.kind] ?? "class" };
  const { value, missing } = convertMechanics(entry.foundry, ctx);
  item.system.activities = value.activities;
  item.effects = value.effects;
  // Sin datos en el libro no se sabe si al rasgo le falta algo: se dice, salvo que solo conceda conjuros o describa el legado
  const spells = isRec(entry.data) && asList(entry.data.spells).length > 0;
  const hasMechanics = Object.keys(value.activities).length > 0 || value.effects.length > 0 || !!entry.uses?.length;
  const onlyText = !hasMechanics && !missing.length && !spells && entry.kind !== "lineage";
  return { value: item, missing: onlyText ? ["textOnly"] : missing };
}

/** Rasgo que concede la especie del compendio, con el contador de Roll2Go que le corresponda. */
export function grantedItem(
  instanceId: string, species: ExportEntry, doc: CompendiumDoc, ctx: Ctx, use: NonNullable<ExportEntry["uses"]>[number] | undefined,
): ItemSource {
  const item: ItemSource = {
    ...structuredClone(doc.source), _id: ctx.itemIds.get(instanceId) ?? ctx.makeId(), _stats: { compendiumSource: doc.uuid },
    flags: { ...(doc.source.flags ?? {}), ...importFlags(instanceId, species) },
  };
  if (use) applyUses(item.system, use, undefined, ctx);
  return item;
}

/** Contador de la especie sin rasgo propio en los compendios: uno con su nombre, para no perder los usos. */
export function useItem(instanceId: string, species: ExportEntry, use: NonNullable<ExportEntry["uses"]>[number], ctx: Ctx): Converted<ItemSource> {
  return {
    value: {
      _id: ctx.itemIds.get(instanceId) ?? ctx.makeId(), name: use.name, type: "feat", img: "icons/svg/item-bag.svg", effects: [],
      system: { type: { value: "race" }, identifier: slug(use.name), source: { rules: "2024" }, uses: usesData(use, undefined, ctx) },
      flags: importFlags(instanceId, species),
    },
    missing: ["textOnly"],
  };
}

/** Opción elegida de un rasgo («Protector»), como rasgo aparte. Las que no están en ningún catálogo son solo un nombre. */
export function choiceItem(instanceId: string, entry: ExportEntry, choice: ExportChoice, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource> {
  const source = choice.entry ?? {
    kind: entry.kind, key: choice.key, bookId: entry.bookId, identifier: "", name: choice.name, nameEs: null, srd: false, data: null,
  };
  return entryItem({ ...source, instanceId }, match, ctx);
}

// Daño escrito a mano: «1d6+2 perforante»
const HAND_DAMAGE = /^\s*(\d*d\d+)\s*(?:([+-])\s*(\d+))?\s*(?:de\s+)?(?:daño\s+)?(\p{L}+)?/iu;
const DAMAGE_WORDS: Record<string, string> = {
  acido: "acid", contundente: "bludgeoning", frio: "cold", fuego: "fire", fuerza: "force", relampago: "lightning", necrotico: "necrotic",
  perforante: "piercing", veneno: "poison", psiquico: "psychic", radiante: "radiant", cortante: "slashing", trueno: "thunder",
};

function handAttack(a: Extract<ExportCustom, { kind: "attack" }>, ctx: Ctx): Record<string, Rec> {
  const m = HAND_DAMAGE.exec(a.damage);
  const word = normalize(m?.[4] ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const part = m && damagePart(m[1], DAMAGE_WORDS[word], m[3] ? `${m[2] === "-" ? "-" : ""}${m[3]}` : "");
  const bonus = /^\s*\+?(-?\d+)\s*$/.exec(a.hit)?.[1];
  if (!part) return {};
  const id = ctx.makeId();
  return { [id]: {
    _id: id, type: "attack", activation: { type: "action", value: 1 }, attack: { flat: true, bonus: bonus ?? "0", type: { value: "melee", classification: "weapon" } },
    damage: { includeBase: false, parts: [part] },
  } };
}

export function customItem(custom: ExportCustom, ctx: Ctx): Converted<ItemSource> {
  const item = (type: string, html: string, system: Rec = {}): ItemSource => ({
    _id: ctx.itemIds.get(custom.instanceId) ?? ctx.makeId(), name: custom.name, type, img: type === "weapon" ? "icons/svg/sword.svg" : "icons/svg/item-bag.svg",
    effects: [], system: { description: { value: html }, identifier: slug(custom.name), ...system }, flags: importFlags(custom.instanceId, null),
  });
  if (custom.kind === "feature") return { value: item("feat", custom.text), missing: [] };
  if (custom.kind === "action") return { value: item("feat", plainToHtml(custom.details)), missing: [] };
  const activities = handAttack(custom, ctx);
  const text = plainToHtml([custom.range, custom.hit, custom.damage, custom.notes].filter((s) => s.trim()).join("\n"));
  return {
    value: item("weapon", text, { type: { value: "natural" }, equipped: true, quantity: 1, activities }),
    missing: Object.keys(activities).length ? [] : ["textOnly"],
  };
}
