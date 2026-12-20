import { describe, expect, it } from "vitest";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import { matchAll } from "@/foundry-module/src/match/match";
import { buildPlan, type ActorState, type ImportPlan } from "@/foundry-module/src/plan";
import { SECTIONS, type ItemSource, type Rec, type Section } from "@/foundry-module/src/types";
import type { ExportEntry, FoundryExport } from "@/lib/shared/foundryExport";
import { B, build, wizard } from "../dnd2024/export/sample";
import { library } from "./library";

const EMPTY: ActorState = { hasRoll2GoItems: false, hasClass: false };
const ids = () => {
  let n = 0;
  return () => `n${String(++n).padStart(15, "0")}`;
};
const planOf = async (data: FoundryExport, sections: readonly Section[] = SECTIONS, actor = EMPTY) =>
  buildPlan({ data, matched: await matchAll(data, library), sections: new Set(sections), options: { spanish: true, compendiumIcons: true }, actor, makeId: ids() });
const plan = async (data: FoundryExport, sections?: readonly Section[]): Promise<ImportPlan> => {
  const p = await planOf(data, sections);
  if ("blocked" in p) throw new Error("bloqueado");
  return p;
};
const named = (p: ImportPlan, name: string) => p.items.filter((i) => i.name === name);
const entry = (key: string, name: string, extra: Partial<ExportEntry> = {}): ExportEntry => ({
  instanceId: `${key}@x`, kind: key.split(":")[0] as ExportEntry["kind"], key, bookId: B, identifier: "", name, nameEs: null, srd: true, data: {}, ...extra,
});
const instanceOf = (i: ItemSource) => (i.flags?.[MODULE_ID] as Rec).instanceId;

const fighter = entry("class:fighter|xphb", "Fighter");
const featureOf = (cls: ExportEntry, name: string, level: number, extra: Partial<ExportEntry> = {}) =>
  entry(`classFeature:${name.toLowerCase()}|fighter|xphb|${level}`, name, { from: { instanceId: cls.instanceId, level }, ...extra });
const fighterData = (entries: ExportEntry[], extra: Partial<FoundryExport> = {}): FoundryExport => ({
  ...build(), entries: [fighter, ...entries], spells: [], classes: [{ instanceId: fighter.instanceId, subclass: null, level: 5, hp: ["max", 6, 6, 6, 6] }], ...extra,
});

describe("buildPlan", () => {
  it("el mago de prueba entero", async () => {
    const p = await plan(build());
    expect(p.items.filter((i) => i.type === "class")).toHaveLength(1);
    const itemIds = p.items.map((i) => i._id);
    expect(new Set(itemIds).size).toBe(itemIds.length);
    expect(itemIds.every((id) => /^\w{16}$/.test(id ?? ""))).toBe(true);
    expect(p.items.every((i) => !!instanceOf(i))).toBe(true);
    expect(p.originalClass).toBe(p.items.find((i) => i.type === "class")!._id);
    expect(named(p, "Trance")).toHaveLength(1);
  });
  it("con solo los conjuros, solo conjuros", async () => {
    const p = await plan(build(), ["spells"]);
    expect(p.items.length).toBeGreaterThan(0);
    expect(p.items.every((i) => i.type === "spell")).toBe(true);
    expect(p.actorUpdate).toEqual({});
    expect(p.warnings).toEqual(["spellsWithoutClass"]);
  });

  const TYPES: Partial<Record<Section, string[]>> = {
    classes: ["class", "subclass"], origin: ["race", "background", "feat"], features: ["feat"], weapons: ["weapon"], gear: ["loot", "equipment", "consumable", "container", "tool"], spells: ["spell"],
  };
  it.each(SECTIONS)("la casilla «%s» sola no toca lo de las demás", async (section) => {
    const s = wizard();
    s.inventory.items.push(
      { id: "a", ref: { book: B, key: "item:greataxe|xphb" }, name: "Gran hacha", quantity: 1, equipped: true, notes: "" },
      { id: "b", ref: null, name: "Llave", quantity: 1, equipped: false, notes: "" },
    );
    const data = build(s);
    const full = await plan(data);
    const p = await plan(data, [section]);
    for (const i of p.items) expect(TYPES[section] ?? []).toContain(i.type);
    for (const [k, v] of Object.entries(p.actorUpdate)) expect(full.actorUpdate[k]).toEqual(v);
    const others = await plan(data, SECTIONS.filter((x) => x !== section));
    expect(Object.keys(p.actorUpdate).filter((k) => k in others.actorUpdate)).toEqual([]);
    expect(p.items.map(instanceOf).filter((id) => others.items.some((i) => instanceOf(i) === id))).toEqual([]);
  });

  it("enano: Dureza enana una sola vez, y los PG máximos no se escriben", async () => {
    const p = await plan(fighterData([entry("species:dwarf|xphb", "Dwarf")]));
    expect(named(p, "Dwarven Toughness")).toHaveLength(1);
    expect(Object.keys(p.actorUpdate).some((k) => k.includes("hp.max"))).toBe(false);
  });
  it("marcadores e introducciones no se crean ni se cuentan", async () => {
    const psi = entry("subclass:psi warrior|fighter|xphb", "Psi Warrior", { from: { instanceId: fighter.instanceId, level: 3 } });
    const of = (name: string, from: ExportEntry) => entry(`subclassFeature:${name}|x`, name, { from: { instanceId: from.instanceId, level: 3 } });
    const p = await plan(fighterData([
      featureOf(fighter, "Fighter Subclass", 3), featureOf(fighter, "Subclass Feature", 7), featureOf(fighter, "Epic Boon", 19),
      featureOf(fighter, "Ability Score Improvement", 4, { data: { asi: true } }), psi, of("Psi Warrior", psi), of("Psionic Power", psi),
    ]));
    expect(p.items.filter((i) => i.type === "feat").map((i) => i.name)).toEqual(["Psionic Power"]);
    expect(p.report.map((r) => r.name)).not.toContain("Epic Boon");
  });
  it("una repetición a un nivel mayor no crea otro rasgo; una parte de otro rasgo sale en el informe", async () => {
    const p = await plan(fighterData([featureOf(fighter, "Second Wind", 1), featureOf(fighter, "Second Wind", 4), featureOf(fighter, "Tactical Trick", 2)]));
    expect(named(p, "Second Wind")).toHaveLength(1);
    expect(named(p, "Tactical Trick")).toHaveLength(0);
    expect(p.report.find((r) => r.name === "Tactical Trick")).toMatchObject({ status: "complete", reasons: ["included"] });
    expect(p.report.filter((r) => r.name === "Second Wind")).toHaveLength(1);
  });
  it("un rasgo incluido en otro con opciones elegidas: las opciones no se pierden", async () => {
    const chosen = [{ key: "optionalFeature:ambush|xphb", name: "Ambush", entry: null }];
    const p = await plan(fighterData([featureOf(fighter, "Tactical Trick", 2, { chosen })]));
    expect(named(p, "Ambush")).toHaveLength(1);
  });
  it("datos del libro con tipos que no tocan: no rompen el plan", async () => {
    // Un archivo lo puede haber escrito cualquiera: lo que llega como número en lugar de texto se ignora
    const x = build();
    const cls = x.entries.find((e) => e.kind === "class")!;
    Object.assign(cls, { bookId: "otro", data: { ...(cls.data as object), table: { columns: [{ label: "X", id: "x", values: [1, 2, null] }] } } });
    Object.assign(x.spells[0], { bookId: "otro", data: { level: 1, components: 3, tags: [5, null], time: 1 } });
    x.inventory.push({
      instanceId: "raro", name: "Raro", quantity: 1, equipped: true, attuned: false, container: null, notes: "",
      entry: { kind: "item", key: "item:raro|x", bookId: "otro", identifier: "", name: "Raro", nameEs: null, srd: true, text: "",
        data: { type: "M", weapon: { range: 5, mastery: 3, properties: "x", damage: 7, damageType: 1 } } } as never,
    });
    await expect(plan(x)).resolves.toBeTruthy();
  });
  it("un rasgo de otro libro en una clase del compendio sí se crea", async () => {
    const p = await plan(fighterData([featureOf(fighter, "Tactical Trick", 2, { bookId: "otro" })]));
    expect(named(p, "Tactical Trick")).toHaveLength(1);
  });
  it("rasgos enlazados con su clase", async () => {
    const p = await plan(fighterData([featureOf(fighter, "Second Wind", 1)]));
    expect(named(p, "Second Wind")[0].flags?.dnd5e).toEqual({ advancementOrigin: `${p.originalClass}.grant1`, advancementRoot: `${p.originalClass}.grant1` });
  });
  it("coste en el recurso de la clase", async () => {
    const foundry = { activities: [{ type: "utility", consumption: { targets: [{ type: "itemUses", value: "1", target: { consumes: { name: "Focus Point" } } }] } }] };
    const p = await plan(fighterData([featureOf(fighter, "Monk's Focus", 2, { bookId: "otro", uses: [{ key: "k", name: "x", max: 2, used: 0, short: "all" }] }), featureOf(fighter, "Golpe", 3, { bookId: "otro", foundry })]));
    const [activity] = Object.values(named(p, "Golpe")[0].system.activities as Record<string, Rec>);
    expect(activity.consumption).toMatchObject({ targets: [{ target: named(p, "Monk's Focus")[0]._id }] });
  });
  it("subclase sin pareja: sus escalas salen de los datos del libro, y el coste, del rasgo que cita", async () => {
    const from = { instanceId: "subclass:psi warrior|fighter|xphb@x", level: 3 };
    const advancement = [{ type: "ScaleValue", title: "Psionic Energy Die", configuration: { identifier: "die", type: "dice", scale: { 3: { number: 4, faces: 6 }, 5: { number: 6, faces: 8 } } } }];
    const uid = "Psionic Power|Fighter|XPHB|Psi Warrior|XPHB|3";
    const p = await plan(fighterData([
      entry("subclass:psi warrior|fighter|xphb", "Psi Warrior", { from: { instanceId: fighter.instanceId, level: 3 }, foundry: { advancement } }),
      entry(`subclassFeature:${uid.toLowerCase()}`, "Psionic Power", { from }),
      entry("subclassFeature:psionic strike|fighter|xphb|psi warrior|xphb|3", "Psionic Strike", { from, foundry: { activities: [{
        type: "damage", consumption: { targets: [{ type: "itemUses", value: "1", target: { prop: "subclassFeature", uid } }] },
        damage: { parts: [{ custom: { enabled: true, formula: "@scale.psi-warrior.die.die" } }] },
      }] } }),
    ], { classes: [{ instanceId: fighter.instanceId, subclass: from.instanceId, level: 5, hp: ["max", 6, 6, 6, 6] }] }));
    const sub = p.items.find((i) => i.type === "subclass")!;
    expect(sub.system).toMatchObject({ identifier: "psi-warrior", classIdentifier: "fighter" });
    expect(Object.values(sub.system.advancement as Record<string, Rec>)).toMatchObject([{ type: "ScaleValue", configuration: { identifier: "die", scale: { 5: { number: 6, faces: 8 } } } }]);
    const [activity] = Object.values(named(p, "Psionic Strike")[0].system.activities as Record<string, Rec>);
    expect(activity.consumption).toMatchObject({ targets: [{ target: named(p, "Psionic Power")[0]._id }] });
    expect(p.report.find((r) => r.name === "Psionic Strike")).toMatchObject({ status: "complete" });
  });
  it("la reserva de dados de la subclase, en el rasgo que la guarda", async () => {
    const from = { instanceId: "subclass:battle master|fighter|xphb@x", level: 3 };
    const advancement = [{ type: "ScaleValue", configuration: { identifier: "superiority", type: "dice", scale: { 3: { number: 4, faces: 8 } } } }];
    const p = await plan(fighterData([
      entry("subclass:battle master|fighter|xphb", "Battle Master", { from: { instanceId: fighter.instanceId, level: 3 }, foundry: { advancement } }),
      entry("subclassFeature:combat superiority|fighter|xphb|battle master|xphb|3", "Combat Superiority", { from }),
    ], { classes: [{ instanceId: fighter.instanceId, subclass: from.instanceId, level: 5, hp: ["max", 6, 6, 6, 6] }] }));
    expect(named(p, "Combat Superiority")[0].system.uses).toEqual({
      max: "@scale.battle-master.superiority.number", spent: 0, recovery: [{ period: "lr", type: "recoverAll" }, { period: "sr", type: "recoverAll" }],
    });
  });
  it("una acción que gasta usos que nadie sabe cuántos son: funciona sin gastar, y se avisa", async () => {
    const foundry = { activities: [{ type: "utility", consumption: { targets: [{ type: "itemUses", value: "1" }] } }] };
    const p = await plan(fighterData([featureOf(fighter, "Truco", 3, { bookId: "otro", foundry })]));
    const [activity] = Object.values(named(p, "Truco")[0].system.activities as Record<string, Rec>);
    expect(activity.consumption).toMatchObject({ targets: [] });
    expect(p.report.find((r) => r.name === "Truco")).toMatchObject({ status: "manual", reasons: ["usesUnknown"] });
  });
  it("contenedor y contenido, aunque el contenido vaya antes", async () => {
    const s = wizard();
    s.inventory.items.push(
      { id: "b", ref: null, name: "Llave", quantity: 1, equipped: false, notes: "", container: "a" },
      { id: "a", ref: { book: B, key: "item:backpack|xphb" }, name: "Mochila", quantity: 1, equipped: false, notes: "" },
    );
    const p = await plan(build(s), ["gear"]);
    const [key, bag] = p.items;
    expect(key.system.container).toBe(bag._id);
  });
  it("usos de la especie en el rasgo que toca; si no existe, en uno propio", async () => {
    const use = (id: string, name: string) => ({ key: `${B}:species:dwarf|xphb#${id}`, name, max: 2, used: 1, short: "none" as const });
    const dwarf = entry("species:dwarf|xphb", "Dwarf", { uses: [use("dwarven-resilience", "Aguante"), use("stonecunning", "Sentido de la piedra")] });
    const p = await plan(fighterData([dwarf]));
    expect(named(p, "Dwarven Resilience")[0].system.uses).toMatchObject({ max: "2", spent: 1 });
    expect(named(p, "Sentido de la piedra")[0].system.uses).toMatchObject({ max: "2", spent: 1 });
  });
  it("sin la casilla de usos, todo llega sin gastar", async () => {
    const data = build(wizard({ featureUses: { [`${B}:classFeature:arcane recovery|wizard|xphb|1`]: 1 } }));
    const spent = (p: ImportPlan) => (p.items.find((i) => i.system.identifier === "arcane-recovery")!.system.uses as Rec).spent;
    expect(spent(await plan(data))).toBe(1);
    expect(spent(await plan(data, SECTIONS.filter((s) => s !== "uses")))).toBe(0);
  });
  it("informe: completo, a mano con su motivo y de dónde sale", async () => {
    const p = await plan(fighterData([entry("feat:sharpshooter|xphb", "Sharpshooter", { from: { instanceId: null, level: 4 } }), entry("feat:fey-touched|xphb", "Fey-Touched", { data: { spells: [{}] } })]));
    const line = (name: string) => p.report.find((r) => r.name === name);
    expect(line("Fighter")).toMatchObject({ section: "classes", status: "complete", source: "compendium" });
    expect(line("Sharpshooter")).toMatchObject({ section: "features", status: "manual", reasons: ["textOnly"], source: "roll2go" });
    expect(line("Fey-Touched")).toMatchObject({ status: "complete" });
  });
  it("no se importa encima de otro personaje", async () => {
    expect(await planOf(build(), SECTIONS, { ...EMPTY, hasClass: true })).toEqual({ blocked: "hasClass" });
    expect(await planOf(build(), SECTIONS, { hasClass: true, hasRoll2GoItems: true })).toEqual({ blocked: "alreadyImported" });
  });
  it("efecto del jugador: un rasgo con su efecto, encendido o no", async () => {
    const data = { ...build(), customEffects: [{ instanceId: "e", name: "Bendición", mod: 2, affects: ["ac" as const, "saves" as const], active: false }] };
    const [item] = named(await plan(data), "Bendición");
    expect(item.effects).toMatchObject([{ disabled: true, system: { changes: [{ key: "system.attributes.ac.bonus", value: 2 }, { key: "system.bonuses.abilities.save", value: 2 }] } }]);
  });
});
