import { describe, expect, it } from "vitest";
import { ENTRY_FORMS, FORM_KINDS, isFormKind, type EntryForm, type FormKind } from "@/lib/rules/entries/form";
import { validateEntryData } from "@/lib/rules/schemas";
import type { EntryData } from "@/lib/rules/types";
import { buildCatalog } from "../dnd2024/fixtureCatalog";

const ctx = { edition: "2024" } as const;
type AnyForm = EntryForm<FormKind, unknown>;
const formOf = (k: FormKind) => ENTRY_FORMS[k] as unknown as AnyForm;

// Datos válidos que el formulario no sabe enseñar del todo
const ODD: { [K in FormKind]: EntryData[K][] } = {
  spell: [{
    level: 2, school: "Q", time: "1 acción o 1 minuto", range: "Personal (muro de 18 metros)", components: "V, R", duration: "8 horas o 24 horas",
    concentration: true, ritual: false, classes: ["wizard", "subclass:life-domain", "x".repeat(200)], tags: ["Algo nuevo", "Salvación de Fuerza", "Salvación de Destreza"],
    damage: { dice: "1d8 + 1d6", scaling: [{ level: 5, dice: "raro" }] }, healing: { dice: "2d8" }, higherLevels: "x".repeat(9000),
  }],
  monster: [],
  background: [],
  item: [
    { type: "G", weight: 10, value: 1200.5, contents: [{ ref: { book: "b", key: "item:rope|xphb" }, quantity: 1 }], container: { weight: 30, volume: null, items: [], weightless: false } },
    { type: "SCF", weight: 0.0125, value: 0, rarity: "unknown (magic)", weapon: { damage: "", damageType: "", properties: ["Vst|x"], category: "", range: "20 pies" } },
    { type: "OTH", weight: 0, value: 0, attunement: false, armor: { ac: 13, dexCap: 3, stealthDisadvantage: false, category: "natural" }, bonuses: { ac: 20, addScores: { str: 40 } }, defenses: { resist: [{ choose: { from: ["cold"], count: 1 } }, "algo"], conditionImmune: ["charmed"] } },
    { type: "M", weight: 1, value: 1, weapon: { damage: "1d6 algo", damageType: "Z", properties: [], mastery: "nueva", category: "exotic" }, armor: { ac: 1, dexCap: null, stealthDisadvantage: false, category: "shield" } },
  ],
};

const block = { name: "Bite {@recharge 5}", text: "x".repeat(9000) };
ODD.monster = [
  {
    size: ["S", "M"], type: "celestial/fiend", tags: ["any race"], alignment: ["L", "NX", "C", "E"], ac: 0, acNote: "11 + the level of the spell", hp: 0, hpFormula: "50 + 10",
    speed: { fly: 60, hover: 1 }, abilities: { str: 0, dex: 30, con: 0, int: 0, wis: 0, cha: 0 }, saves: { con: "+4 plus PB" }, skills: { other: "+3" }, senses: ["Darkvision 60 ft.", "darkvision 30 ft."],
    passive: 0, languages: ["", "Common"], cr: "", resist: ["bludgeoning from nonmagical attacks"], immune: [], vulnerable: [], conditionImmune: ["charmed|xphb"],
    traits: [], actions: Array.from({ length: 70 }, () => block), bonus: [{ name: "", text: "" }], reactions: [], legendary: [], environment: ["planar, feywild"],
  },
];

ODD.background = [
  {
    abilities: ["wis", "str", "dex"], feat: { book: "otro", key: "feat:x|y" }, skills: ["anyProficientSkill"], tools: ["", "anyTool", "x".repeat(400)],
    equipment: {
      C: [{ ref: { book: "b", key: "item:a|b" }, displayName: "un libro", value: 5, quantity: 0 }, { quantity: 2 }, { choose: { kinds: ["gaming", "artisan"], label: "Uno" } }],
      A: Array.from({ length: 40 }, () => ({ value: 1.5 })), B: [],
    },
    feature: { name: "", text: "x".repeat(9000) }, suggestions: { ideals: [""], specialty: { name: "", text: "", options: [] } },
  },
  { abilities: ["str", "dex", "con", "int", "wis", "cha"], feat: null, skills: [], tools: [], equipment: { A: [{ value: 0 }] } },
];

describe("formularios de elementos", () => {
  for (const kind of FORM_KINDS) {
    describe(kind, () => {
      const form = formOf(kind);
      const fromCatalog = [...buildCatalog().values()].filter((e) => e.ref.key.startsWith(`${kind}:`)).map((e) => e.data);
      it("abrir y guardar sin tocar nada no cambia los datos", () => {
        const all = [...fromCatalog, ...ODD[kind]] as EntryData[FormKind][];
        expect(all.length).toBeGreaterThan(0);
        for (const d of all) for (const edition of ["2024", "2014"] as const) {
          expect(validateEntryData(kind, d)).toMatchObject({ ok: true });
          expect(form.data(form.fields(d, { edition }), d, { edition })).toEqual({ ok: true, data: d });
          expect(form.data(JSON.parse(JSON.stringify(form.fields(d, { edition }))), d, { edition })).toEqual({ ok: true, data: d });
        }
      });
      it("lo que no tiene forma de formulario da errores y no falla", () => {
        for (const bad of [null, undefined, [], "x", 3, {}, { level: {}, range: [], time: null, tags: "x" }]) {
          const r = form.data(bad, null, ctx);
          expect(r.ok).toBe(false);
          if (!r.ok) expect(Object.keys(r.errors).length).toBeGreaterThan(0);
        }
      });
    });
  }
  it("solo estos tipos tienen formulario", () => {
    expect([isFormKind("spell"), isFormKind("class"), isFormKind("toString"), isFormKind("")]).toEqual([true, false, false, false]);
  });
});
