import { describe, expect, it } from "vitest";
import { actorData } from "@/foundry-module/src/convert/actor";
import { classItem, classScales } from "@/foundry-module/src/convert/classes";
import type { Ctx } from "@/foundry-module/src/convert/context";
import { SECTIONS, type Rec, type Section } from "@/foundry-module/src/types";
import type { ClassData } from "@/lib/rules/types";
import type { ExportClass, ExportEntry, FoundryExport } from "@/lib/shared/foundryExport";
import { build, wizard } from "../dnd2024/export/sample";
import { DOCS } from "./library";

const all = new Set<Section>(SECTIONS);
const only = (...s: Section[]) => new Set<Section>(s);
const of = (data: FoundryExport, sections = all) => actorData(data, sections).value;

describe("actorData", () => {
  it("características, competencias, espacios y estado del mago de prueba", () => {
    const a = of(build());
    expect(a).toMatchObject({
      name: "Gromar", "system.abilities.int.value": 17, "system.abilities.int.proficient": 1, "system.abilities.str.proficient": 0,
      "system.skills.prc.value": 1, "system.skills.arc.value": 0, "system.spells.spell1.value": 1, "system.attributes.hp.value": 5,
      "system.traits.languages.value": ["common"], "system.tools.calligrapher.value": 1, "system.traits.weaponProf.value": ["sim"],
    });
  });
  it("no escribe lo que calcula dnd5e", () => {
    expect(Object.keys(of(build())).filter((k) => /movement|senses|\.ac\b|hp\.max/.test(k))).toEqual([]);
  });
  it("una casilla solo toca lo suyo", () => {
    expect(Object.keys(of(build(), only("name")))).toEqual(["name"]);
    expect(of(build(), only("spells", "weapons", "gear", "features", "image"))).toEqual({});
    expect(Object.keys(of(build(), only("coins"))).every((k) => k.startsWith("system.currency."))).toBe(true);
  });
  it("medias competencias, pericias, maestrías y defensas", () => {
    const x = build();
    x.proficiencies.skills = { stealth: 2, history: 0.5 };
    x.proficiencies.masteries = [{ key: "item:hand crossbow|xphb", bookId: "b" }];
    x.defenses = [
      { kind: "resist", type: "fire" }, { kind: "immune", type: "poison" }, { kind: "conditionImmune", type: "poisoned" }, { kind: "resist", type: null },
      { kind: "vulnerable", type: "ectoplasma" },
    ];
    expect(of(x)).toMatchObject({
      "system.skills.ste.value": 2, "system.skills.his.value": 0.5, "system.traits.weaponProf.mastery.value": ["handcrossbow"],
      "system.traits.dr.value": ["fire"], "system.traits.di.value": ["poison"], "system.traits.ci.value": ["poisoned"], "system.traits.dv.custom": "ectoplasma",
    });
  });
  it("idiomas y herramientas que dnd5e no tiene no se pierden", () => {
    const x = build(wizard({ languages: "Élfico; Lengua de las sombras" }));
    x.proficiencies.tools = ["calligrapher's supplies", "anyGamingSet", "anyArtisansTool"];
    const r = actorData(x, all);
    expect(r.value["system.traits.languages.custom"]).toBe("Élfico; Lengua de las sombras");
    // Las que quedan por elegir, con un nombre legible
    expect(r.missing).toEqual(["Gaming Set", "Artisans Tool"]);
  });
  it("magia de pacto, dados de golpe no, PG y agotamiento", () => {
    const x = build();
    x.expected.slots = { levels: {}, pact: { count: 2, level: 1 } };
    x.state = { ...x.state, slotsUsed: { pact: 1 }, exhaustion: 2, inspiration: true, hp: { current: 4, temp: 3 } };
    expect(of(x)).toMatchObject({
      "system.spells.pact.value": 1, "system.attributes.exhaustion": 2, "system.attributes.inspiration": true, "system.attributes.hp.temp": 3,
    });
  });
  it("la biografía es HTML: lo que escribe el jugador va escapado; los campos de texto, tal cual", () => {
    const x = build(wizard({ notes: "<script>a()</script>", appearance: "Alto & rubio" }));
    const a = of(x, only("biography"));
    expect(a["system.details.biography.value"]).toContain("&lt;script&gt;");
    expect(a["system.details.biography.value"]).toContain("<p><strong>Hola</strong></p>");
    expect(a["system.details.appearance"]).toBe("Alto & rubio");
  });
});

describe("classItem", () => {
  let n = 0;
  const ctx: Ctx = {
    makeId: () => `a${String(++n).padStart(15, "0")}`, useSpanish: true, compendiumIcons: true, scales: new Set(), itemIds: new Map([["c", "CLASS"], ["s", "SUB"]]),
    keyIds: new Map(), resources: new Map(), sources: new Map(), books: new Map(),
  };
  const cls = (extra: Partial<ExportClass> = {}): ExportClass => ({ instanceId: "c", subclass: null, level: 2, hp: ["max", 4], ...extra });
  const entry = (data: Partial<ClassData> = {}): ExportEntry => ({
    instanceId: "c", kind: "class", key: "class:wizard|xphb", bookId: "b", identifier: "wizard", name: "Wizard", nameEs: "Mago", srd: true, data,
  });
  const wizardDoc = DOCS.find((d) => d.source._id === "wizard")!;
  const advancement = (item: { system: Rec }, type: string) => Object.values(item.system.advancement as Record<string, Rec>).filter((a) => a.type === type);

  it("nivel, PG de cada nivel y dados gastados", () => {
    const { value } = classItem(cls(), entry(), wizardDoc, [], 1, ctx);
    expect(value).toMatchObject({ _id: "CLASS", name: "Mago", type: "class", system: { levels: 2, identifier: "wizard", hd: { spent: 1 } } });
    expect(advancement(value, "HitPoints")).toMatchObject([{ value: { 1: "max", 2: 4 } }]);
  });
  it("cada rasgo creado queda enlazado con el nivel que lo da", () => {
    const uuid = "Compendium.dnd5e.classes24.Item.wizArcane";
    const r = classItem(cls(), entry(), wizardDoc, [{ id: "FEATURE", uuid, level: 1 }], 0, ctx);
    expect(advancement(r.value, "ItemGrant")).toMatchObject([{ value: { added: { FEATURE: uuid } } }]);
    expect(r.origins.get("FEATURE")).toBe("CLASS.grant1");
  });
  it("una clase de otro libro: dado, lanzamiento y escalas de su tabla", () => {
    const data: Partial<ClassData> = {
      hitDie: 10, spellcasting: { ability: "cha", progression: "half", mode: "list" },
      table: { columns: [
        { id: "runic-power", label: "Poder rúnico", values: Array.from({ length: 20 }, (_, i) => String(i < 4 ? 2 : 3)) },
        { id: "rune-die", label: "Dado", values: Array.from({ length: 20 }, () => "1d6") }, { id: "texto", label: "Nota", values: Array.from({ length: 20 }, () => "hola") },
      ] },
    };
    const e = { ...entry(data), identifier: "death-knight", name: "Death Knight" };
    const { value } = classItem(cls(), e, undefined, [], 0, ctx);
    expect(value.system).toMatchObject({ hd: { denomination: "d10", spent: 0 }, spellcasting: { progression: "half", ability: "cha" } });
    expect(advancement(value, "ScaleValue").map((a) => a.configuration)).toMatchObject([
      { identifier: "runic-power", type: "number", scale: { 1: { value: 2 }, 5: { value: 3 } } }, { identifier: "rune-die", type: "dice", scale: { 1: { number: 1, faces: 6 } } },
    ]);
    expect([...classScales(e, undefined, new Map())]).toEqual(["death-knight.runic-power", "death-knight.rune-die"]);
  });
  it("las escalas de una clase del compendio", () => {
    const doc = structuredClone(wizardDoc);
    (doc.source.system.advancement as Rec).x = { type: "ScaleValue", configuration: { identifier: "die" } };
    expect([...classScales(entry(), doc, new Map())]).toEqual(["wizard.die"]);
  });
});
