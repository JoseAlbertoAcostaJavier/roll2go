// Datos del personaje que van en la propia ficha (actor) de dnd5e, por casilla. No se escribe lo que dnd5e calcula a partir de los
// objetos: PG máximos, CA, velocidad y sentidos. Si se escribiera, contaría dos veces o taparía los cambios de la partida.
import { ABILITIES } from "@/lib/rules/types";
import type { FoundryExport } from "@/lib/shared/foundryExport";
import type { Converted, Rec, Section } from "../types";
import { escapeHtml, plainToHtml } from "./context";
import { ARMOR, conditionId, DAMAGE_TYPES, languageId, SIZES, SKILLS, toolId, weaponId, WEAPONS } from "./ids";

const unique = <T,>(list: T[]) => [...new Set(list)];

function abilities(x: FoundryExport, out: Rec, missing: string[]): void {
  const p = x.proficiencies;
  for (const a of ABILITIES) {
    out[`system.abilities.${a}.value`] = x.abilities[a];
    out[`system.abilities.${a}.proficient`] = p.saves.includes(a) ? 1 : 0;
  }
  for (const [name, id] of Object.entries(SKILLS)) out[`system.skills.${id}.value`] = p.skills[name] ?? 0;
  for (const name of p.tools) {
    const id = toolId(name);
    if (id) out[`system.tools.${id}.value`] = 1;
    else missing.push(name.replace(/^any(?=[A-Z])/, "").replace(/([a-z])([A-Z])/g, "$1 $2"));
  }
  const known = (list: string[], table: Record<string, string>) => unique(list.flatMap((k) => table[k] ?? []));
  const custom = (list: string[], table: Record<string, string>) => list.filter((k) => !table[k]).join("; ");
  Object.assign(out, {
    "system.traits.armorProf.value": known(p.armor, ARMOR), "system.traits.armorProf.custom": custom(p.armor, ARMOR),
    "system.traits.weaponProf.value": known(p.weapons, WEAPONS), "system.traits.weaponProf.custom": custom(p.weapons, WEAPONS),
    "system.traits.weaponProf.mastery.value": unique(p.masteries.map((m) => weaponId(m.key))),
  });
  for (const [kind, field] of [["resist", "dr"], ["immune", "di"], ["vulnerable", "dv"], ["conditionImmune", "ci"]] as const) {
    const types = x.defenses.filter((d) => d.kind === kind).flatMap((d) => d.type ?? []);
    const isKnown = (t: string) => (kind === "conditionImmune" ? !!conditionId(t) : DAMAGE_TYPES.has(t));
    out[`system.traits.${field}.value`] = types.filter(isKnown);
    out[`system.traits.${field}.custom`] = types.filter((t) => !isKnown(t)).join("; ");
  }
  const { size } = x.character.details;
  if (size) out["system.traits.size"] = SIZES[size];
}

function languages(x: FoundryExport, out: Rec): void {
  const list = x.proficiencies.languages.map((l) => ({ name: l.name, id: l.key && languageId(l.key) }));
  out["system.traits.languages.value"] = unique(list.flatMap((l) => l.id || []));
  out["system.traits.languages.custom"] = list.filter((l) => !l.id).map((l) => l.name).join("; ");
}

function slots(x: FoundryExport, out: Rec): void {
  const { levels, pact } = x.expected.slots;
  const { slotsUsed } = x.state;
  for (const [level, max] of Object.entries(levels)) out[`system.spells.spell${level}.value`] = Math.max(0, max - (slotsUsed[level] ?? 0));
  if (pact) out["system.spells.pact.value"] = Math.max(0, pact.count - (slotsUsed.pact ?? 0));
}

function biography(x: FoundryExport, out: Rec): void {
  const d = x.character.details;
  // Campos de texto: FoundryVTT los muestra escapados
  for (const [field, value] of Object.entries({
    alignment: d.alignment, appearance: d.appearance, trait: d.personality, ideal: d.ideals, bond: d.bonds, flaw: d.flaws, gender: d.gender,
    eyes: d.eyes, hair: d.hair, skin: d.skin, height: d.height, weight: d.weight, age: d.age, faith: d.faith,
  })) out[`system.details.${field}`] = value;
  // La biografía es HTML: `backstory` viene limpio; el resto lo ha escrito el jugador
  const section = (title: string, text: string) => (text.trim() ? `<h3>${escapeHtml(title)}</h3>${plainToHtml(text)}` : "");
  out["system.details.biography.value"] = [
    d.backstory, section("Organizaciones", d.organizations), section("Aliados", d.allies), section("Enemigos", d.enemies), section("Notas", d.notes),
    ...d.extraNotes.map((n) => section(n.title, n.text)), section("Otras posesiones", x.otherPossessions),
    ...x.customConditions.map((c) => section(c.name, c.description)),
  ].join("");
}

export function actorData(x: FoundryExport, sections: ReadonlySet<Section>): Converted<Rec> {
  const out: Rec = {};
  const missing: string[] = [];
  const has = (s: Section) => sections.has(s);
  if (has("name")) out.name = x.character.name;
  if (has("abilities")) abilities(x, out, missing);
  if (has("languages")) languages(x, out);
  if (has("slots")) slots(x, out);
  if (has("biography")) biography(x, out);
  if (has("xp")) out["system.details.xp.value"] = x.state.xp;
  if (has("coins")) for (const [coin, n] of Object.entries(x.coins)) out[`system.currency.${coin}`] = n;
  if (has("hp")) Object.assign(out, {
    "system.attributes.hp.value": x.state.hp.current, "system.attributes.hp.temp": x.state.hp.temp || null,
    "system.attributes.exhaustion": x.state.exhaustion, "system.attributes.inspiration": x.state.inspiration,
  });
  return { value: out, missing };
}
