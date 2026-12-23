// Conjuros → objetos de dnd5e.
import type { SpellData } from "@/lib/rules/types";
import type { ExportSpell } from "@/lib/shared/foundryExport";
import type { CompendiumDoc, Converted, ItemSource, Rec } from "../types";
import { baseItem, damagePart } from "./base";
import { asList, isRec, type Ctx } from "./context";
import { SCHOOLS } from "./ids";
import { convertMechanics } from "./mechanics";

const METHODS: Record<ExportSpell["method"], string> = { spell: "spell", pact: "pact", innate: "innate", atwill: "atwill", special: "innate" };
const PREPARED: Record<ExportSpell["prepared"], number> = { unprepared: 0, prepared: 1, always: 2 };

// Los textos que escribe el importador de Roll2Go («1 acción adicional», «18 metros (60 pies)»)
const UNITS: [RegExp, string][] = [[/asalto/, "round"], [/minuto/, "minute"], [/hora/, "hour"], [/día/, "day"]];
const unitOf = (s: string) => UNITS.find(([re]) => re.test(s))?.[1];

function activation(time: string): Rec {
  const value = Number(/^\d+/.exec(time)?.[0] ?? 1);
  if (/^\d+ acción adicional/.test(time)) return { type: "bonus", value };
  if (/^\d+ reacción/.test(time)) return { type: "reaction", value, condition: time.split(/,\s*/).slice(1).join(", ") };
  return { type: /^\d+ acción/.test(time) ? "action" : (unitOf(time) ?? "special"), value };
}
function range(text: string): Rec {
  const feet = /\((\d+(?:[.,]\d+)?) pies\)/.exec(text)?.[1];
  if (feet) return { value: feet.replace(/[.,]/g, ""), units: "ft" };
  const miles = /\((\d+) millas?\)/.exec(text)?.[1];
  if (miles) return { value: miles, units: "mi" };
  return /^Personal/.test(text) ? { units: "self" } : text === "Toque" ? { units: "touch" } : { units: "spec", special: text };
}
function duration(text: string): Rec {
  if (/^Instantáneo/.test(text)) return { units: "inst" };
  if (/disipe/.test(text)) return { units: "perm" };
  const amount = /(\d+) \p{L}+/u.exec(text)?.[1];
  const unit = unitOf(text);
  return amount && unit ? { value: amount, units: unit } : { units: "spec" };
}

const SAVES: Record<string, string> = { Fuerza: "str", Destreza: "dex", Constitución: "con", Inteligencia: "int", Sabiduría: "wis", Carisma: "cha" };
const DAMAGE_TAGS: Record<string, string> = {
  "de ácido": "acid", contundente: "bludgeoning", "de frío": "cold", "de fuego": "fire", "de fuerza": "force", "de relámpago": "lightning",
  necrótico: "necrotic", perforante: "piercing", "de veneno": "poison", psíquico: "psychic", radiante: "radiant", cortante: "slashing", "de trueno": "thunder",
};

// Sin datos de FoundryVTT: la tirada que dicen sus etiquetas, con sus dados
function activityFromTags(data: SpellData, ctx: Ctx): Record<string, Rec> {
  const tags: string[] = Array.isArray(data.tags) ? data.tags.filter((t: unknown): t is string => typeof t === "string") : [];
  const save = tags.map((t) => SAVES[t.replace("Salvación de ", "")]).find(Boolean);
  const type = tags.map((t) => DAMAGE_TAGS[t.replace(/^Daño /, "")]).find(Boolean);
  const id = ctx.makeId();
  const healing = data.healing && damagePart(data.healing.dice, "healing");
  if (healing) return { [id]: { _id: id, type: "heal", healing } };
  const part = data.damage && damagePart(data.damage.dice, type);
  const parts = part ? [part] : [];
  if (save) return { [id]: { _id: id, type: "save", save: { ability: [save], dc: { calculation: "spellcasting", formula: "" } }, damage: { onSave: data.level ? "half" : "none", parts } } };
  if (tags.includes("Ataque de conjuro")) {
    return { [id]: { _id: id, type: "attack", attack: { ability: "spellcasting", type: { value: "ranged", classification: "spell" } }, damage: { includeBase: false, parts } } };
  }
  return part ? { [id]: { _id: id, type: "damage", damage: { parts } } } : {};
}

function spellSystem(d: SpellData): Rec {
  const components = String(d.components ?? "");
  const material = /\((.*)\)\s*$/.exec(components)?.[1] ?? "";
  const letters = components.replace(/\(.*\)/, "").split(/,\s*/).map((c) => c.trim());
  return {
    level: d.level ?? 0, school: SCHOOLS[d.school] ?? "", activation: activation(String(d.time ?? "")), range: range(String(d.range ?? "")),
    duration: duration(String(d.duration ?? "")), materials: { value: material },
    properties: [
      ...(letters.includes("V") ? ["vocal"] : []), ...(letters.includes("S") ? ["somatic"] : []), ...(letters.includes("M") ? ["material"] : []),
      ...(d.concentration ? ["concentration"] : []), ...(d.ritual ? ["ritual"] : []),
    ],
  };
}

export function spellItem(spell: ExportSpell, match: CompendiumDoc | undefined, ctx: Ctx): Converted<ItemSource> {
  const item = baseItem(spell.instanceId, spell, match, "spell", ctx);
  const missing: string[] = [];
  if (!match && isRec(spell.data)) {
    const data = spell.data as unknown as SpellData;
    Object.assign(item.system, spellSystem(data));
    const { value, missing: lost } = convertMechanics(spell.foundry, ctx, item);
    const known = Object.keys(value.activities).length > 0;
    // Con datos del libro que no se entienden no se inventa otra tirada
    const book = isRec(spell.foundry) && asList(spell.foundry.activities).length > 0;
    item.system.activities = known || book ? value.activities : activityFromTags(data, ctx);
    item.effects = value.effects;
    missing.push(...lost);
    if (!missing.length && !Object.keys(item.system.activities as Rec).length) missing.push("textOnly");
  } else if (!match) missing.push("textOnly");

  Object.assign(item.system, {
    method: METHODS[spell.method], prepared: PREPARED[spell.prepared],
    ...(spell.ability ? { ability: spell.ability } : {}),
    ...(spell.caster && ctx.sources.get(spell.caster) ? { sourceItem: ctx.sources.get(spell.caster) } : {}),
  });
  if (spell.uses) {
    const recovery = [{ period: "lr", type: "recoverAll" }, ...(spell.uses.short ? [{ period: "sr", type: "recoverAll" }] : [])];
    item.system.uses = { max: String(spell.uses.max), spent: spell.uses.used, recovery };
  }
  if (spell.method === "special") missing.push("howToCast");
  return { value: item, missing };
}
