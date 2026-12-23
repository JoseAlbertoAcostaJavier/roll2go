import { describe, expect, test } from "vitest";
import { planFoundry, planImport } from "@/lib/rules/import/plan";
import { matchFoundry } from "@/lib/rules/import/foundry";
import type { NormalizedEntry } from "@/lib/rules/import/normalize";

const mk = (key: string, srd52: boolean, kind = "feat"): NormalizedEntry =>
  ({ kind, key, identifier: "", parent: null, name: key, description: "", srd52, data: {} }) as unknown as NormalizedEntry;

describe("planImport", () => {
  const incoming = [mk("feat:a|xphb", true), mk("feat:b|xphb", false)];

  test("sin --srd-only importa todo", () => {
    const plan = planImport([], incoming, { srdOnly: false });
    expect(plan.upserts.map((e) => e.key)).toEqual(["feat:a|xphb", "feat:b|xphb"]);
    expect(plan.deletes).toEqual([]);
  });

  test("con --srd-only descarta lo que no es SRD y borra lo que ya existía", () => {
    const plan = planImport(["feat:b|xphb"], incoming, { srdOnly: true });
    expect(plan.upserts.map((e) => e.key)).toEqual(["feat:a|xphb"]);
    expect(plan.deletes).toEqual(["feat:b|xphb"]);
  });

  test("las claves existentes que ya no llegan se borran", () => {
    const plan = planImport(["feat:a|xphb", "feat:viejo|xphb"], incoming, { srdOnly: false });
    expect(plan.deletes).toEqual(["feat:viejo|xphb"]);
  });

  test("reimportar lo mismo no borra nada", () => {
    const plan = planImport(incoming.map((e) => e.key), incoming, { srdOnly: false });
    expect(plan.deletes).toEqual([]);
  });
});

describe("planFoundry", () => {
  const species = { ...mk("species:elf|xphb", true, "species"), data: { traits: ["Trance"] } } as unknown as NormalizedEntry;
  const incoming = [mk("feat:a|xphb", true), mk("feat:b|xphb", true), species];
  const foundry = new Map([["feat:a|xphb", { effects: [1] }], ["feat:b|xphb", { effects: [2] }]]);

  test("solo entradas que ya existen, y de ellas solo lo que cambia", () => {
    const existing = [
      { key: "feat:a|xphb", foundry: { effects: [0] } }, { key: "species:elf|xphb", foundry: { system: {} } }, { key: "feat:c|xphb", foundry: { effects: [3] } },
    ];
    expect(planFoundry(existing, incoming, foundry)).toEqual([
      { key: "feat:a|xphb", foundry: { effects: [1] } }, { key: "species:elf|xphb", traits: ["Trance"] },
    ]);
  });
  test("los rasgos de un monstruo no son los de una especie", () => {
    const monster = { ...mk("monster:orc|xmm", true, "monster"), data: { traits: [{ name: "X" }] } } as unknown as NormalizedEntry;
    expect(planFoundry([{ key: "monster:orc|xmm" }], [monster], new Map())).toEqual([]);
  });
  test("lo que ya está al día no sale", () => {
    expect(planFoundry([{ key: "feat:a|xphb", foundry: { effects: [1] } }, { key: "species:elf|xphb", traits: ["Trance"] }], incoming, foundry)).toEqual([]);
  });
});

describe("matchFoundry", () => {
  test("empareja por nombre|fuente sin distinguir mayúsculas y quita name/source", () => {
    const entries = [mk("feat:alert|xphb", true), mk("spell:alert|xphb", true, "spell")];
    const m = matchFoundry(entries, {
      feats: { feat: [{ name: "Alert", source: "XPHB", activities: { x: 1 } }] },
    });
    expect(m.get("feat:alert|xphb")).toEqual({ activities: { x: 1 } });
    expect(m.has("spell:alert|xphb")).toBe(false);
  });

  test("rasgos de clase se emparejan con clase y nivel", () => {
    const entries = [mk("classFeature:rage|barbarian|phb|1", true, "classFeature")];
    const m = matchFoundry(entries, {
      classes: { classFeature: [
        { name: "Rage", source: "PHB", className: "Barbarian", classSource: "PHB", level: 2, a: 0 },
        { name: "Rage", source: "PHB", className: "Barbarian", classSource: "PHB", level: 1, a: 1 },
      ] },
    });
    expect(m.get("classFeature:rage|barbarian|phb|1")).toMatchObject({ a: 1 });
  });

  test("las opciones se emparejan por nombre y libro", () => {
    const m = matchFoundry([mk("optionalFeature:trip attack|xphb", false, "optionalFeature")], {
      optionalFeatures: { optionalfeature: [{ name: "Trip Attack", source: "XPHB", activities: [{ type: "save" }] }] },
    });
    expect(m.get("optionalFeature:trip attack|xphb")).toEqual({ activities: [{ type: "save" }] });
  });

  test("los rasgos de especie van a su especie o a su legado, sin perder los datos que ya tuviera", () => {
    const f = (name: string, raceName: string) => ({ name, source: "XPHB", raceName, raceSource: "XPHB", effects: [] });
    const m = matchFoundry([
      mk("species:aasimar|xphb", false, "species"), mk("species:human|xphb", true, "species"),
      mk("lineage:dragonborn (black)|xphb", true, "lineage"), mk("lineage:drow|xphb", true, "lineage"),
    ], {
      races: {
        race: [{ name: "Aasimar", source: "XPHB", system: { a: 1 } }],
        raceFeature: [f("Healing Hands", "Aasimar"), f("Breath Weapon", "Dragonborn (Black)"), f("Drow Magic", "Elf; Drow Lineage"), f("Nadie", "Nada")],
      },
    });
    expect(m.get("species:aasimar|xphb")).toEqual({ system: { a: 1 }, traits: [{ name: "Healing Hands", effects: [] }] });
    expect(m.get("lineage:dragonborn (black)|xphb")).toEqual({ traits: [{ name: "Breath Weapon", effects: [] }] });
    expect(m.get("lineage:drow|xphb")).toEqual({ traits: [{ name: "Drow Magic", effects: [] }] });
    expect(m.size).toBe(3);
  });
});
