// Especie, trasfondo, rasgos, dotes y lo añadido a mano → objetos de dnd5e.
import type { EntryKind, LineageData, SpeciesData } from "@/lib/rules/types";
import type { ExportChoice, ExportCustom, ExportEntry, ExportTrait, FoundryExport } from "@/lib/shared/foundryExport";
import { normalize } from "../match/aliases";
import type { CompendiumDoc, Converted, ItemSource, Rec } from "../types";
import { applyUses, baseItem, damagePart, LONG, sourceOf, usesData } from "./base";
import { asList, importFlags, isRec, MODULE_ID, plainToHtml, slug, type Ctx } from "./context";
import { PLACEHOLDER } from "./icons";
import { bookMechanics, bookUses, convertMechanics, makeEffect } from "./mechanics";

// Reservas de dados de subclase: el libro las da en una tabla, que aquí llega como escala
const ONE_BACK = { period: "sr", type: "formula", formula: "1" };
const POOLS = [
  { feature: "psionic power", scale: "psi-warrior.die", short: ONE_BACK }, { feature: "psionic power", scale: "soulknife.die", short: ONE_BACK },
  { feature: "combat superiority", scale: "battle-master.superiority", short: { period: "sr", type: "recoverAll" } },
];

// Rasgos que solo presentan los conjuros de la clase o la subclase, que se exportan aparte
const SPELL_LIST = /(?:^spellcasting|^pact magic| spells)$/;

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

/**
 * Apunta en el objeto qué contador de Roll2Go lleva, para devolver sus usos con «Actualizar Roll2Go». Los que solo dice el
 * texto (con `formula`) no los cuenta Roll2Go: no se apuntan.
 */
function markUse(item: ItemSource, use: NonNullable<ExportEntry["uses"]>[number] | undefined): void {
  if (!use || use.formula) return;
  const mark = isRec(item.flags?.[MODULE_ID]) ? item.flags[MODULE_ID] : {};
  item.flags = { ...item.flags, [MODULE_ID]: { ...mark, useKey: use.key } };
}

export function entryItem(entry: ExportEntry, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource> {
  const type = TYPES[entry.kind] ?? "feat";
  const item = baseItem(entry.instanceId, entry, match, type, ctx);
  const bookMax = isRec(entry.foundry) && isRec(entry.foundry.system) ? entry.foundry.system["uses.max"] : undefined;
  const maxFormula = bookMax ?? entry.uses?.[0]?.formula;
  // Con varios contadores (una especie), cada uno va a su propio rasgo
  if (entry.uses?.length === 1 && type === "feat") {
    applyUses(item.system, entry.uses[0], maxFormula, ctx);
    markUse(item, entry.uses[0]);
  }
  if (match) return { value: item, missing: [] };

  if (type === "race") Object.assign(item.system, speciesSystem(entry.data, null));
  if (type !== "feat") return { value: item, missing: [] };
  item.system.type = { value: SUBTYPES[entry.kind] ?? "class" };
  const pool = POOLS.find((p) => p.feature === normalize(entry.name) && ctx.scales.has(p.scale));
  if (pool) item.system.uses = { max: `@scale.${pool.scale}.number`, spent: entry.uses?.[0]?.used ?? 0, recovery: [LONG, pool.short] };
  else if (!entry.uses?.length) {
    // Roll2Go no los cuenta: lo gastado solo se sabe en FoundryVTT
    const uses = bookUses(entry.foundry, ctx);
    // Los que copian la reserva de la subclase gastan de ella
    if (uses && !POOLS.some((p) => String(uses.max).includes(`@scale.${p.scale}.`))) {
      const { "uses.spent": spent } = (entry.foundry as { system: Rec }).system;
      item.system.uses = { ...uses, spent: typeof spent === "number" ? spent : 0 };
      item.flags = { ...item.flags, [MODULE_ID]: { ...(item.flags?.[MODULE_ID] as Rec), foundryUses: true } };
    }
  }
  const { value, missing } = convertMechanics(entry.foundry, ctx, item);
  item.system.activities = value.activities;
  item.effects = value.effects;
  // Sin datos en el libro no se sabe si al rasgo le falta algo: se dice, salvo que solo conceda conjuros o describa el legado
  const spells = isRec(entry.data) && asList(entry.data.spells).length > 0;
  const hasMechanics = Object.keys(value.activities).length > 0 || value.effects.length > 0;
  const onlyText = !hasMechanics && !missing.length && !spells && entry.kind !== "lineage"
    && !SPELL_LIST.test(normalize(entry.name));
  return { value: item, missing: onlyText ? ["textOnly"] : missing };
}

/** Lo que la propia especie ya aplica en la ficha: no hay nada que hacer a mano. */
const APPLIED = /^(?:superior )?darkvision$/;

export const traitId = (species: ExportEntry, trait: ExportTrait): string => `${species.instanceId}/${slug(trait.name)}`;

/** Rasgo de una especie que no está en los compendios. */
export function traitItem(
  species: ExportEntry, trait: ExportTrait, use: NonNullable<ExportEntry["uses"]>[number] | undefined, ctx: Ctx,
): Converted<ItemSource> {
  const { key, bookId, srd } = species;
  const { value, missing } = entryItem({
    kind: "lineage", key, bookId, srd, identifier: slug(trait.name), data: null, instanceId: traitId(species, trait), ...trait, ...(use ? { uses: [use] } : {}),
  }, undefined, ctx);
  const onlyText = !missing.length && !Object.keys(value.system.activities as Rec).length && !value.effects?.length && !APPLIED.test(normalize(trait.name));
  return { value, missing: onlyText ? ["textOnly"] : missing };
}

/** Rasgo que concede la especie del compendio, con el texto y el contador de Roll2Go que le correspondan. */
export function grantedItem(
  instanceId: string, species: ExportEntry, doc: CompendiumDoc, ctx: Ctx, use: NonNullable<ExportEntry["uses"]>[number] | undefined,
  trait?: ExportTrait,
): ItemSource {
  const item: ItemSource = {
    ...structuredClone(doc.source), _id: ctx.itemIds.get(instanceId) ?? ctx.makeId(), _stats: { compendiumSource: doc.uuid },
    flags: { ...(doc.source.flags ?? {}), ...importFlags(instanceId, { ...species, name: doc.source.name }, ctx) },
  };
  if (trait?.nameEs) {
    if (ctx.useSpanish) item.name = trait.nameEs;
    item.system.description = { ...(isRec(item.system.description) ? item.system.description : {}), value: trait.text };
  }
  bookMechanics(item, trait?.foundry, ctx);
  if (use) applyUses(item.system, use, undefined, ctx);
  markUse(item, use);
  return item;
}

/** Contador de la especie sin rasgo propio en los compendios: uno con su nombre, para no perder los usos. */
export function counterItem(instanceId: string, species: ExportEntry, use: NonNullable<ExportEntry["uses"]>[number], ctx: Ctx): Converted<ItemSource> {
  const value: ItemSource = {
    _id: ctx.itemIds.get(instanceId) ?? ctx.makeId(), name: use.name, type: "feat", img: PLACEHOLDER, effects: [],
    system: { type: { value: "race" }, identifier: slug(use.name), source: sourceOf(species, ctx), uses: usesData(use, undefined, ctx) },
    flags: importFlags(instanceId, species, ctx),
  };
  markUse(value, use);
  return { value, missing: ["textOnly"] };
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
    _id: ctx.itemIds.get(custom.instanceId) ?? ctx.makeId(), name: custom.name, type, img: PLACEHOLDER,
    effects: [], system: { description: { value: html }, identifier: slug(custom.name), ...system }, flags: importFlags(custom.instanceId, null, ctx),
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

type CustomEffect = FoundryExport["customEffects"][number];
const EFFECT_KEYS: Record<CustomEffect["affects"][number], string[]> = {
  ac: ["system.attributes.ac.bonus"], attack: ["system.bonuses.mwak.attack", "system.bonuses.rwak.attack"],
  damage: ["system.bonuses.mwak.damage", "system.bonuses.rwak.damage"], saves: ["system.bonuses.abilities.save"],
  checks: ["system.bonuses.abilities.check"], spellAttack: ["system.bonuses.msak.attack", "system.bonuses.rsak.attack"],
  spellDc: ["system.bonuses.spell.dc"], speed: ["system.attributes.movement.bonus"],
};

/** Efecto creado por el jugador: un rasgo con su efecto, encendido solo si lo estaba en Roll2Go. */
export function customEffectItem(e: CustomEffect, ctx: Ctx): Converted<ItemSource> {
  const changes = e.affects.flatMap((a) => (EFFECT_KEYS[a] ?? []).map((key) => ({ key, type: "add", phase: "initial", value: e.mod })));
  return {
    value: {
    _id: ctx.itemIds.get(e.instanceId) ?? ctx.makeId(), name: e.name, type: "feat", img: PLACEHOLDER, system: { identifier: slug(e.name) },
      effects: [makeEffect(ctx, e.name, changes, { disabled: !e.active })], flags: importFlags(e.instanceId, null, ctx),
    },
    missing: [],
  };
}
