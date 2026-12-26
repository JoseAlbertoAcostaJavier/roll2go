import { describe, expect, it } from "vitest";
import { alignmentLabel, speedLabel } from "@/lib/rules/dnd2024/catalog/monsterLabels";
import { monsterForm, type MonsterFields } from "@/lib/rules/entries/monsterForm";
import type { MonsterData } from "@/lib/rules/types";

const ctx = { edition: "2024" } as const;
const blank = monsterForm.fields(null, ctx);
const make = (f: Partial<MonsterFields>, prev: MonsterData | null = null) => monsterForm.data({ ...(prev ? monsterForm.fields(prev, ctx) : blank), ...f }, prev, ctx);
const ok = (f: Partial<MonsterFields>, prev: MonsterData | null = null) => {
  const r = make(f, prev);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.data;
};
const errorsOf = (f: Partial<MonsterFields>) => {
  const r = make(f);
  return r.ok ? [] : Object.keys(r.errors);
};
const orc: Partial<MonsterFields> = {
  size: ["M"], type: "humanoid", alignment: "CE", ac: 13, acNote: "cuero", hp: 38, hpFormula: "7d8+7", cr: "3", speed: { ...blank.speed, walk: 20, fly: 40 },
  abilities: { str: 16, dex: 11, con: 12, int: 7, wis: 11, cha: 10 }, saves: [{ id: "con", bonus: "4" }], resist: ["slashing"],
  actions: [{ name: "Gran hacha", text: "Impacto: 9 (1d12+3) de daño cortante." }],
};

describe("criaturas escritas a mano", () => {
  it("el orco del PDF", () => {
    const d = ok(orc);
    expect(d).toEqual({
      size: ["M"], type: "humanoid", tags: [], alignment: ["C", "E"], ac: 13, acNote: "cuero", hp: 38, hpFormula: "7d8+7", cr: "3",
      speed: { walk: 20, fly: 40 }, abilities: orc.abilities, saves: { con: "+4" }, skills: {}, senses: [], passive: 10, initiative: 0, languages: [], gear: [],
      resist: ["slashing"], immune: [], vulnerable: [], conditionImmune: [], environment: [],
      traits: [], actions: orc.actions, bonus: [], reactions: [], legendary: [],
    });
    expect(speedLabel(d.speed)).toBe("20 pies, volar 40 pies");
    expect(alignmentLabel(d.alignment)).toBe("Caótico malvado");
  });

  it("calcula la Percepción pasiva y la iniciativa, y las recalcula al cambiar lo que usan", () => {
    const abilities = { ...orc.abilities!, dex: 14, wis: 14 };
    const d = ok({ ...orc, abilities });
    expect([d.passive, d.initiative]).toEqual([12, 2]);
    expect(ok({ ...orc, abilities, skills: [{ id: "perception", bonus: "+5" }] }).passive).toBe(15);
    expect(ok({ ...orc, abilities, passive: 18, initiative: 7 })).toMatchObject({ passive: 18, initiative: 7 });
    // Al volver a abrirla sigue en «Calcular»
    expect(monsterForm.fields(d, ctx)).toMatchObject({ passive: null, initiative: null });
    expect(ok({ abilities: { ...abilities, wis: 8, dex: 8 } }, d)).toMatchObject({ passive: 9, initiative: -1 });
    const fixed = { ...d, passive: 18 };
    expect(ok({ abilities: { ...abilities, wis: 8 } }, fixed).passive).toBe(18);
  });

  it("sentidos con distancia y otros escritos", () => {
    const senses = { darkvision: 60, blindsight: null, tremorsense: 30, truesight: null, other: ["huele el miedo", ""] };
    const d = ok({ ...orc, senses });
    expect(d.senses).toEqual(["darkvision 60 ft.", "tremorsense 30 ft.", "huele el miedo"]);
    expect(monsterForm.fields(d, ctx).senses).toEqual({ ...senses, other: ["huele el miedo"] });
  });

  it("errores en su campo", () => {
    expect(errorsOf({ ...orc, abilities: { ...orc.abilities!, str: 31, dex: 0 } })).toEqual(["abilities.str", "abilities.dex"]);
    expect(errorsOf({ ...orc, ac: -1, hp: -5 })).toEqual(["ac", "hp"]);
    expect(errorsOf({ ...orc, cr: "31" })).toEqual(["cr"]);
    expect(errorsOf({ ...orc, actions: [{ name: " ", text: "x" }] })).toEqual(["actions.0.name"]);
    expect(errorsOf({ ...orc, traits: Array.from({ length: 61 }, () => ({ name: "a", text: "b" })) })).toEqual(["blocks"]);
    expect(errorsOf({ ...orc, saves: [{ id: "con", bonus: "mucho" }], skills: [{ id: "stealth", bonus: "+1" }, { id: "stealth", bonus: "+2" }] })).toEqual(["saves.0.bonus", "skills.1.id"]);
    expect(errorsOf({ ...orc, size: [], type: "", alignment: "XX" })).toEqual(["size", "type", "alignment"]);
    expect(errorsOf({ ...orc, speed: { ...blank.speed, fly: -5 } })).toEqual(["speed.fly"]);
  });

  it("cambiar una cosa de una criatura importada conserva lo que no se entiende", () => {
    const spirit: MonsterData = {
      ...ok(orc), type: "celestial/fiend", alignment: ["L", "NX", "C", "E"], cr: "", ac: 0, acNote: "11 + the level of the spell", abilities: { str: 0, dex: 11, con: 0, int: 0, wis: 0, cha: 0 },
      senses: ["blindsight 30 ft. (blind beyond this radius)"], resist: ["bludgeoning from nonmagical attacks"], saves: { con: "+4 plus PB" }, conditionImmune: ["charmed|xphb"],
    };
    const changed = ok({ hp: 50, resist: ["bludgeoning from nonmagical attacks", "fire"], saves: [{ id: "con", bonus: "+4 plus PB" }, { id: "dex", bonus: "-1" }] }, spirit);
    expect(changed).toEqual({ ...spirit, hp: 50, resist: ["bludgeoning from nonmagical attacks", "fire"], saves: { con: "+4 plus PB", dex: "-1" } });
  });
});
