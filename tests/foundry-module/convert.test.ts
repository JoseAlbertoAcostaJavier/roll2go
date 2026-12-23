import { describe, expect, it } from "vitest";
import { convertMechanics } from "@/foundry-module/src/convert/mechanics";
import { customItem, entryItem } from "@/foundry-module/src/convert/entries";
import { inventoryItem } from "@/foundry-module/src/convert/gear";
import { spellItem } from "@/foundry-module/src/convert/spells";
import type { Ctx } from "@/foundry-module/src/convert/context";
import type { CompendiumDoc, Rec } from "@/foundry-module/src/types";
import type { ExportEntry, ExportItem, ExportSpell } from "@/lib/shared/foundryExport";
import { DOCS } from "./library";

const ctx = (extra: Partial<Ctx> = {}): Ctx => {
  let n = 0;
  return {
    makeId: () => `id${String(++n).padStart(14, "0")}`, useSpanish: true, compendiumIcons: true, scales: new Set(["monk.die"]),
    itemIds: new Map(), keyIds: new Map(), resources: new Map(), sources: new Map(),
    books: new Map([
      ["b", { key: "XPHB", name: "Manual", rules: "2024", own: false }], ["xge", { key: "XGE", name: "Xanathar", rules: "2014", own: false }],
      ["mio", { key: "MIO", name: "Mi libro", rules: "2024", own: true }],
    ]), ...extra,
  };
};
const doc = (id: string): CompendiumDoc => DOCS.find((d) => d.source._id === id)!;
const values = (v: unknown) => Object.values(v as Rec) as Rec[];

const entry = (extra: Partial<ExportEntry> = {}): ExportEntry => ({
  instanceId: "e@x", kind: "subclassFeature", key: "subclassFeature:x|fighter|xphb|psi warrior|xphb|3", bookId: "b", identifier: "x",
  name: "Feature", nameEs: "Rasgo", srd: false, data: { level: 3 }, text: "<p>Texto</p>", ...extra,
});
const SHIELD = {
  level: 1, school: "A", time: "1 reacción, que realizas cuando te alcanza un ataque", range: "Personal", components: "V, S", duration: "1 asalto",
  concentration: false, ritual: false, classes: [], tags: [] as string[],
};
const spell = (extra: Partial<ExportSpell> = {}): ExportSpell => ({
  instanceId: "s@x", kind: "spell", key: "spell:shield|xphb", bookId: "b", identifier: "shield", name: "Shield", nameEs: "Escudo", srd: true,
  text: "<p>Escudo</p>", data: SHIELD, caster: "wiz", giver: "b:class:wizard|xphb", origin: "Mago", ability: "int", method: "spell",
  prepared: "prepared", ...extra,
});

// Datos abreviados reales de 5etools
const PSIONIC = {
  system: { "uses.max": "@scale.psi-warrior.die.number" },
  activities: [{
    name: "Psionic Strike", type: "damage", activation: { type: "action" },
    consumption: { targets: [{ type: "itemUses", value: "1", target: { prop: "subclassFeature", uid: "Psionic Power|Fighter|XPHB|Psi Warrior|XPHB|3" } }] },
    target: { affects: { count: "1", type: "creature" } }, range: { units: "ft", value: "30" },
    damage: { parts: [{ custom: { enabled: true, formula: "@scale.psi-warrior.die.die + @abilities.int.mod" }, types: ["force"] }] },
  }],
};
const HEALING_LIGHT = {
  system: { "uses.max": "1 + @classes.warlock.levels", "uses.recovery": [{ period: "lr", type: "recoverAll" }] },
  activities: [{
    type: "heal", activation: { type: "bonus" },
    consumption: {
      scaling: { allowed: true, max: "clamp(@abilities.cha.mod, 1, @item.uses.value)" },
      targets: [{ type: "itemUses", value: "1", scaling: { mode: "amount" } }],
    },
    target: { affects: { count: "1", type: "creature" } }, range: { units: "ft", value: "60" },
    healing: { types: ["healing"], custom: { enabled: true, formula: "(@scaling)d6" }, scaling: { number: 1 } },
  }],
};
const HAND_OF_HEALING = {
  activities: [{
    name: "Healing Hand", type: "heal", activation: { type: "action" },
    consumption: { targets: [{ type: "itemUses", value: "1", target: { consumes: { name: "Focus Point" } } }] },
    healing: { types: ["healing"], custom: { enabled: true, formula: "@scale.monk.die + @abilities.wis.mod" } },
  }],
};

describe("convertMechanics", () => {
  it("acción con su escala y su coste en otro rasgo", () => {
    const keyIds = new Map([["subclassfeature:psionic power|fighter|xphb|psi warrior|xphb|3", "POWER"]]);
    const r = convertMechanics(PSIONIC, ctx({ scales: new Set(["psi-warrior.die"]), keyIds }));
    expect(r.missing).toEqual([]);
    expect(values(r.value.activities)).toMatchObject([{
      type: "damage", name: "Psionic Strike", range: { value: "30", units: "ft" },
      consumption: { targets: [{ type: "itemUses", target: "POWER", value: "1" }] },
      damage: { parts: [{ custom: { enabled: true, formula: "@scale.psi-warrior.die.die + @abilities.int.mod" }, types: ["force"] }] },
    }]);
    const [id, a] = Object.entries(r.value.activities)[0];
    expect(id).toMatch(/^\w{16}$/);
    expect(a._id).toBe(id);
  });
  it("sin la escala en la clase, la acción no se crea a medias", () => {
    const r = convertMechanics(PSIONIC, ctx());
    expect(r.value.activities).toEqual({});
    expect(r.missing).toContain("scale");
  });
  it("coste en un recurso de la clase; si no está, se dice", () => {
    const r = convertMechanics(HAND_OF_HEALING, ctx({ resources: new Map([["focus point", "FOCUS"]]) }));
    expect(values(r.value.activities)[0]).toMatchObject({ consumption: { targets: [{ target: "FOCUS" }] } });
    expect(convertMechanics(HAND_OF_HEALING, ctx()).missing).toEqual(["cost"]);
  });
  it.each(["summon", "enchant", "cast", "transform"])("%s queda a mano", (type) => {
    expect(convertMechanics({ activities: [{ type, profiles: [] }] }, ctx())).toEqual({ value: { activities: {}, effects: [] }, missing: [type] });
  });
  it("teletransporte, y desde qué nivel se ve cada acción", () => {
    const r = convertMechanics({ activities: [{
      type: "teleport", range: { value: "60", units: "ft" }, teleport: { units: "ft", evil: 1 }, visibility: { level: { min: 11 }, identifier: "monk" },
    }] }, ctx());
    expect(r.missing).toEqual([]);
    expect(values(r.value.activities)).toEqual([expect.objectContaining({
      type: "teleport", teleport: { units: "ft" }, visibility: { level: { min: 11 }, identifier: "monk" },
    })]);
  });
  it("una acción de un tipo que no se conoce se avisa, no desaparece", () => {
    expect(convertMechanics({ activities: [{ type: "forward" }] }, ctx()).missing).toEqual(["activity"]);
  });
  it("CA por otra característica: de la clave antigua a la de dnd5e 6", () => {
    const changes = [{ key: "system.attributes.ac.calc", mode: "OVERRIDE", value: "unarmoredBard" }];
    const r = convertMechanics({ effects: [{ name: "Armor", transfer: true, changes }] }, ctx());
    expect(r.value.effects).toMatchObject([{
      name: "Armor", transfer: true, disabled: false, system: { changes: [{ key: "system.attributes.ac.calcs", type: "add", value: "unarmoredBard" }] },
    }]);
  });
  it("efecto que aplica una acción: enlazado y sin transferirse", () => {
    const r = convertMechanics({
      activities: [{ type: "save", save: { ability: ["wis"], dc: { calculation: "spellcasting" } }, effects: [{ foundryId: "fear" }] }],
      effects: [{ foundryId: "fear", name: "Frightened", duration: { rounds: 1 }, statuses: ["frightened"] }],
    }, ctx());
    const [effect] = r.value.effects;
    expect(effect).toMatchObject({ transfer: false, statuses: ["frightened"], duration: { value: 1, units: "rounds" } });
    expect(values(r.value.activities)[0]).toMatchObject({
      effects: [{ _id: effect._id }], save: { ability: ["wis"], dc: { calculation: "spellcasting", formula: "" } },
    });
  });
  it("claves y fórmulas fuera de la lista no pasan", () => {
    const change = (key: string, value: unknown) =>
      convertMechanics({ effects: [{ name: "x", transfer: true, changes: [{ key, mode: "ADD", value }] }] }, ctx());
    expect(change("flags.dnd5e.x", "1")).toEqual({ value: { activities: {}, effects: [] }, missing: ["effect"] });
    expect(change("system.attributes.hp.bonuses.overall", "alert(1)").missing).toEqual(["effect"]);
    const roll = (formula: string) => convertMechanics({ activities: [{ type: "utility", roll: { formula } }] }, ctx());
    expect(roll("1d6; alert(1)")).toEqual({ value: { activities: {}, effects: [] }, missing: ["formula"] });
    expect(roll("max(1, @abilities.cha.mod)d8 + 2").missing).toEqual([]);
    expect(roll("1d6r1 + 2d20kh").missing).toEqual([]);
    expect(roll("(floor((@details.level + 1) / 6))d8[on hit]").missing).toEqual([]);
    expect(roll("1d8[<b>x</b>]").missing).toEqual(["formula"]);
    expect(roll("1d8[on hit").missing).toEqual(["formula"]);
  });
  it("ventajas y mínimos de dnd5e 6, con sus condiciones, y la luz de la ficha en la mesa", () => {
    const one = (change: Rec) => convertMechanics({ effects: [{ name: "x", changes: [change] }] }, ctx());
    const changes = (change: Rec) => (one(change).value.effects[0]?.system as Rec | undefined)?.changes;
    expect(changes({ key: "save", mode: "dnd5e.advantage", value: 1 })).toEqual([{ key: "save", type: "dnd5e.advantage", phase: "initial", value: 1 }]);
    expect(changes({ key: "attack", mode: "dnd5e.advantage", value: 1, conditions: { k: "item.classIdentifier", v: "sorcerer" } })).toEqual([
      { key: "attack", type: "dnd5e.advantage", phase: "initial", value: 1, conditions: '{"k":"item.classIdentifier","v":"sorcerer"}' },
    ]);
    expect(changes({ key: "token.light.dim", mode: "OVERRIDE", value: 90 })).toEqual([{ key: "token.light.dim", type: "override", phase: "initial", value: 90 }]);
    for (const bad of [
      { key: "hp", mode: "dnd5e.advantage", value: 1 }, { key: "save", mode: "dnd5e.otro", value: 1 }, { key: "token.actorId", mode: "OVERRIDE", value: "x" },
      { key: "save", mode: "dnd5e.advantage", value: 1, conditions: { k: "a", v: { constructor: 1 } } },
    ]) expect(one(bad).missing).toEqual(["effect"]);
  });
  it("campos que no se conocen se descartan", () => {
    const r = convertMechanics({ activities: [{ type: "utility", macro: "x", roll: { formula: "1d6", evil: 1 } }] }, ctx());
    const [a] = values(r.value.activities);
    expect(a).not.toHaveProperty("macro");
    expect(a.roll).toEqual({ formula: "1d6" });
  });
  it("datos con otra forma no rompen nada", () => {
    for (const bad of [null, 3, "x", [], { activities: "x", effects: [null, 3] }, { activities: [{ type: "save", save: 3 }] }]) {
      expect(() => convertMechanics(bad, ctx())).not.toThrow();
    }
  });
});

describe("entryItem", () => {
  it("con pareja: las mecánicas del compendio, con nombre y texto de Roll2Go y los usos gastados", () => {
    const r = entryItem(entry({ uses: [{ key: "k", name: "Arcana", max: 1, used: 1, short: "none" }] }), doc("wizArcane"), ctx());
    expect(r.missing).toEqual([]);
    expect(r.value).toMatchObject({
      name: "Rasgo", type: "feat", img: "icons/wizArcane.webp",
      system: { identifier: "arcane-recovery", uses: { max: "1", spent: 1 }, description: { value: "<p>Texto</p>" } },
      flags: { "roll2go-importer": { instanceId: "e@x", key: entry().key, bookId: "b" } }, _stats: { compendiumSource: doc("wizArcane").uuid },
    });
    // El documento del compendio no se toca
    expect(doc("wizArcane").source.name).toBe("Arcane Recovery");
  });
  it("sin pareja: usos con la fórmula del libro, para que suban de nivel", () => {
    const r = entryItem(entry({ foundry: HEALING_LIGHT, uses: [{ key: "k", name: "x", max: 4, used: 2, short: "none" }] }), undefined, ctx());
    expect(r.missing).toEqual([]);
    expect(r.value.system).toMatchObject({
      uses: { max: "1 + @classes.warlock.levels", spent: 2, recovery: [{ period: "lr", type: "recoverAll" }] }, type: { value: "class" }, identifier: "x",
    });
  });
  it("recuperación en descanso corto, entera o en parte", () => {
    const recovery = (short: "all" | number) =>
      (entryItem(entry({ uses: [{ key: "k", name: "x", max: 2, used: 0, short }] }), undefined, ctx()).value.system.uses as Rec).recovery;
    expect(recovery("all")).toEqual([{ period: "lr", type: "recoverAll" }, { period: "sr", type: "recoverAll" }]);
    expect(recovery(1)).toEqual([{ period: "lr", type: "recoverAll" }, { period: "sr", type: "formula", formula: "1" }]);
  });
  it("solo texto: se dice; si solo da conjuros, está completo", () => {
    expect(entryItem(entry(), undefined, ctx()).missing).toEqual(["textOnly"]);
    // Un contador no aplica la regla: también es a mano
    expect(entryItem(entry({ uses: [{ key: "k", name: "x", max: 1, used: 0, short: "none" }] }), undefined, ctx()).missing).toEqual(["textOnly"]);
    expect(entryItem(entry({ kind: "feat", data: { spells: [{}] } }), undefined, ctx()).missing).toEqual([]);
    expect(entryItem(entry({ name: "Light Domain Spells" }), undefined, ctx()).missing).toEqual([]);
    expect(entryItem(entry({ kind: "background", data: {} }), undefined, ctx()).missing).toEqual([]);
  });
  it("nombres en inglés si se pide; el identificador, siempre en inglés", () => {
    expect(entryItem(entry(), undefined, ctx({ useSpanish: false })).value.name).toBe("Feature");
    expect(entryItem(entry({ identifier: "", name: "Hunter's Prey" }), undefined, ctx()).value.system.identifier).toBe("hunters-prey");
    // El que esperan dnd5e y CPR; en un libro propio, el suyo
    const superiority = { identifier: "combat-superiority", name: "Combat Superiority" };
    expect(entryItem(entry(superiority), undefined, ctx()).value.system.identifier).toBe("superiority-dice");
    expect(entryItem(entry({ ...superiority, bookId: "mio" }), undefined, ctx()).value.system.identifier).toBe("combat-superiority");
  });
  it("especie sin pareja: su velocidad y su visión, que FoundryVTT lee de ella", () => {
    const r = entryItem(entry({ kind: "species", data: { speed: 35, darkvision: 60, creatureType: "humanoid", size: ["M"] } }), undefined, ctx());
    expect(r.value).toMatchObject({
      type: "race", system: { movement: { speeds: { walk: 35 } }, senses: { ranges: { darkvision: 60 } }, type: { value: "humanoid" } },
    });
  });
});

describe("origen y prioridad de los datos de 5etools", () => {
  const HEAL = { type: "heal", healing: { types: ["healing"], custom: { enabled: true, formula: "1d10" } } };
  const system = (r: { value: { system: Rec } }) => r.value.system;
  const mark = (r: { value: { flags?: Rec } }) => r.value.flags?.["roll2go-importer"] as Rec;
  const shieldDoc = doc("shield");

  it("cada objeto lleva su libro y sus reglas", () => {
    expect(system(entryItem(entry({ bookId: "xge" }), undefined, ctx())).source).toEqual({ book: "XGE", rules: "2014" });
    expect(system(entryItem(entry({ bookId: "mio" }), undefined, ctx())).source).toEqual({ custom: "Mi libro", rules: "2024" });
    expect(system(entryItem(entry({ bookId: "nadie" }), undefined, ctx())).source).toEqual({ rules: "2024" });
    expect(system(entryItem(entry({ bookId: "xge" }), doc("wizArcane"), ctx())).source).toEqual({ rules: "2024" });
  });
  it("apunta qué es en 5etools, salvo lo de libros propios", () => {
    expect(mark(entryItem(entry({ bookId: "xge" }), undefined, ctx())).source5e).toEqual({ name: "Feature", source: "XGE", kind: "subclassFeature" });
    expect(mark(entryItem(entry({ bookId: "mio" }), undefined, ctx()))).not.toHaveProperty("source5e");
  });
  it("si 5etools lo pide, sus acciones y usos sustituyen a los del compendio", () => {
    const foundry = { ignoreSrdActivities: true, activities: [HEAL], system: { "uses.max": "@prof", "uses.recovery": [{ period: "sr", type: "recoverAll" }] } };
    const r = entryItem(entry({ foundry, uses: [{ key: "k", name: "x", max: 2, used: 1, short: "all" }] }), doc("wizArcane"), ctx());
    expect(system(r).uses).toEqual({ max: "@prof", spent: 1, recovery: [{ period: "sr", type: "recoverAll" }] });
    expect(values(system(r).activities)).toMatchObject([{ type: "heal" }]);
    expect(values(system(spellItem(spell({ foundry }), shieldDoc, ctx())).activities)).toMatchObject([{ type: "heal" }]);
  });
  it("sin la marca, o si no se convierte entero, se queda lo del compendio", () => {
    const activities = (foundry: Rec) => system(spellItem(spell({ foundry }), shieldDoc, ctx())).activities;
    expect(activities({ activities: [HEAL] })).toEqual({ a: { type: "utility" } });
    expect(activities({ ignoreSrdActivities: true, activities: [HEAL, { type: "summon" }] })).toEqual({ a: { type: "utility" } });
    expect(activities({ ignoreSrdActivities: true })).toEqual({ a: { type: "utility" } });
  });
  it("un efecto sin nombre toma el del rasgo, y el icono del que sustituye", () => {
    const rage = doc("wizArcane");
    rage.source.img = "icons/rage.webp";
    rage.source.effects = [{ _id: "old", name: "Rage", img: "icons/fire.webp", system: { changes: [] } }];
    const effect = { changes: [{ key: "system.traits.dr.value", mode: "ADD", value: "fire" }] };
    const foundry = { ignoreSrdActivities: true, effects: [effect] };
    const of = (match: typeof rage | undefined, more: Rec = {}) => entryItem(entry({ name: "Rage", nameEs: "Furia", foundry: { ...foundry, ...more } }), match, ctx()).value.effects;
    expect(of(rage)).toMatchObject([{ _id: "old", name: "Furia", img: "icons/fire.webp" }]);
    expect(of(rage, { effects: [{ ...effect, name: "Propio", img: "icons/otro.webp" }] })).toMatchObject([{ name: "Propio", img: "icons/otro.webp" }]);
    // Con acciones nuevas, los efectos también son nuevos
    expect((of(rage, { activities: [HEAL] })![0] as Rec)._id).not.toBe("old");
    expect(of(undefined)).toMatchObject([{ name: "Furia", img: "icons/svg/aura.svg" }]);
  });
  it("si asaltos y segundos no cuadran, valen los segundos (Rage: 10 minutos)", () => {
    const duration = (d: Rec) => convertMechanics({ effects: [{ name: "x", duration: d, statuses: ["prone"] }] }, ctx()).value.effects[0].duration;
    expect(duration({ rounds: 10, seconds: 600 })).toEqual({ value: 600, units: "seconds" });
    expect(duration({ rounds: 10, seconds: 60 })).toEqual({ value: 10, units: "rounds" });
    expect(duration({ rounds: 1 })).toEqual({ value: 1, units: "rounds" });
  });
  it("los usos que solo trae 5etools se ponen, sin apuntarlos como contador de Roll2Go", () => {
    const own = (sys: Rec) => entryItem(entry({ kind: "lineage", foundry: { activities: [HEAL], system: sys } }), undefined, ctx()).value;
    const lr = [{ period: "lr", type: "recoverAll" }];
    const item = own({ "uses.max": "@prof", "uses.recovery": lr });
    expect(item.system.uses).toEqual({ max: "@prof", spent: 0, recovery: lr });
    expect(item.flags?.["roll2go-importer"]).toMatchObject({ foundryUses: true });
    expect(item.flags?.["roll2go-importer"]).not.toHaveProperty("useKey");
    expect(own({ "uses.max": "20", "uses.spent": 20, "uses.recovery": [{ period: "lr", type: "loseAll" }] }).system.uses).toMatchObject({ max: "20", spent: 20 });
    // La reserva de dados de la subclase es una sola: sus rasgos gastan de ella, no llevan la suya
    const psi = { ...ctx(), scales: new Set(["psi-warrior.die"]) };
    const field = entry({ name: "Protective Field", foundry: { activities: [HEAL], system: { "uses.max": "@scale.psi-warrior.die.number", "uses.recovery": lr } } });
    expect(entryItem(field, undefined, psi).value.system.uses).toBeUndefined();
    expect(own({ "uses.max": "@scale.nadie.nada" }).system.uses).toBeUndefined();
  });
  it("un arma conserva su ataque si 5etools solo añade otra acción", () => {
    const line: ExportItem = {
      instanceId: "i", name: "x", quantity: 1, equipped: false, attuned: false, container: null, notes: "",
      entry: { kind: "item", key: "item:greataxe|xphb", bookId: "b", identifier: "greataxe", name: "Greataxe", nameEs: null, srd: true, data: {}, foundry: { ignoreSrdActivities: true, activities: [HEAL] } },
    };
    expect(values(system(inventoryItem(line, doc("greataxe"), ctx())).activities).map((a) => a.type).sort()).toEqual(["attack", "heal"]);
  });
  it("Booming Blade: el daño que dice 5etools, no un ataque inventado", () => {
    const foundry = { activities: [{
      type: "damage", target: { affects: { count: "1", type: "creature" }, template: { units: "" } },
      damage: { parts: [{ custom: { enabled: true, formula: "(floor(((@details.level + @attributes.spell.level) + 1) / 6))d8[on hit]" }, types: ["thunder"] }] },
    }] };
    const r = spellItem(spell({ bookId: "xge", foundry, data: { ...SHIELD, tags: ["Ataque de conjuro", "Daño de trueno"] } }), undefined, ctx());
    expect(r.missing).toEqual([]);
    expect(values(system(r).activities)).toMatchObject([{ type: "damage", damage: { parts: [{ types: ["thunder"] }] } }]);
    expect(system(r).source).toMatchObject({ rules: "2014" });
  });
  it("una acción que no se puede convertir no se sustituye por otra inventada", () => {
    const data = { ...SHIELD, damage: { dice: "1d4" }, tags: ["Daño de fuego"] };
    const r = spellItem(spell({ foundry: { activities: [{ type: "enchant" }] }, data }), undefined, ctx());
    expect([r.missing, system(r).activities]).toEqual([["enchant"], {}]);
  });
});

describe("spellItem", () => {
  it("con pareja: forma de lanzarlo y quién lo da", () => {
    const r = spellItem(spell(), doc("shield"), ctx({ sources: new Map([["wiz", "class:wizard"]]) }));
    expect(r).toMatchObject({
      missing: [], value: {
        name: "Escudo", system: { method: "spell", prepared: 1, sourceItem: "class:wizard", ability: "int", activities: { a: { type: "utility" } } },
      },
    });
  });
  it("sin pareja: escuela, tiempo, alcance, componentes y duración", () => {
    const data = {
      ...SHIELD, school: "V", time: "1 acción adicional", range: "18 metros (60 pies)", components: "V, S, M (un huevo)",
      duration: "Concentración, hasta 10 minutos", concentration: true, ritual: true,
    };
    expect(spellItem(spell({ data }), undefined, ctx()).value.system).toMatchObject({
      level: 1, school: "evo", activation: { type: "bonus", value: 1 }, range: { value: "60", units: "ft" }, duration: { value: "10", units: "minute" },
      properties: ["vocal", "somatic", "material", "concentration", "ritual"], materials: { value: "un huevo" },
    });
  });
  it("sin pareja ni datos: tirada de salvación con su daño", () => {
    const data = { ...SHIELD, damage: { dice: "2d6" }, tags: ["Daño de trueno", "Salvación de Constitución"] };
    const r = spellItem(spell({ data }), undefined, ctx());
    expect(values(r.value.system.activities)).toMatchObject([{
      type: "save", save: { ability: ["con"] }, damage: { parts: [{ number: 2, denomination: 6, types: ["thunder"] }] },
    }]);
  });
  it("usos gratis, con recuperación corta si la tiene", () => {
    const uses = (u: ExportSpell["uses"]) => spellItem(spell({ uses: u }), undefined, ctx()).value.system.uses;
    expect(uses({ max: 1, used: 1 })).toEqual({ max: "1", spent: 1, recovery: [{ period: "lr", type: "recoverAll" }] });
    expect(uses({ max: 1, used: 0, short: true })).toMatchObject({ recovery: [{ period: "lr" }, { period: "sr" }] });
  });
  it("uno especial nunca sale a voluntad, y se avisa", () => {
    const r = spellItem(spell({ method: "special" }), doc("shield"), ctx());
    expect(r.value.system.method).toBe("innate");
    expect(r.missing).toEqual(["howToCast"]);
  });
});

describe("inventoryItem y customItem", () => {
  const GREATAXE: NonNullable<ExportItem["entry"]> = {
    kind: "item", key: "item:greataxe|xphb", bookId: "b", identifier: "greataxe", name: "Greataxe", nameEs: "Gran hacha", srd: true,
    data: { type: "M", weight: 7, value: 3000 },
  };
  const item = (extra: Partial<ExportItem> = {}): ExportItem => ({
    instanceId: "i1", name: "Gran hacha", quantity: 2, equipped: true, attuned: false, container: null, notes: "", entry: GREATAXE, ...extra,
  });
  const made = (data: object) => inventoryItem(item({ entry: { ...GREATAXE, name: "X", data } }), undefined, ctx()).value;

  it("con pareja: conserva sus acciones; cambian cantidad, equipo y contenedor", () => {
    const r = inventoryItem(item({ container: "mochila" }), doc("greataxe"), ctx({ itemIds: new Map([["mochila", "BAG"]]) }));
    expect(r.value).toMatchObject({
      name: "Gran hacha", type: "weapon", system: { quantity: 2, equipped: true, attuned: false, container: "BAG", activities: { a: { type: "attack" } } },
    });
  });
  it("mejorado: el objeto del compendio con su bonificador, y la marca del objeto base", () => {
    const r = inventoryItem(item({ bonus: 1 }), doc("greataxe"), ctx()).value;
    expect(r).toMatchObject({
      name: "Gran hacha +1", system: { magicalBonus: "1", rarities: ["uncommon"], activities: { a: { type: "attack" } } },
      flags: { "roll2go-importer": { bonus: 1, source5e: { name: "Greataxe" } } },
    });
    expect((r.system.properties as string[]).filter((p) => p === "mgc")).toHaveLength(1);
    expect(inventoryItem(item({ bonus: 3 }), doc("greataxe"), ctx({ useSpanish: false })).value.name).toBe("Greataxe +3");
    const plain = inventoryItem(item(), doc("greataxe"), ctx()).value;
    expect(JSON.stringify(plain)).not.toMatch(/magicalBonus":"\d|"bonus":|"uncommon"/);
  });
  it("mejorado sin pareja: armadura, escudo y munición, cada uno en su sitio", () => {
    const better = (data: object, bonus: 1 | 2 | 3) => inventoryItem(item({ bonus, entry: { ...GREATAXE, name: "X", data } }), undefined, ctx()).value;
    const armor = (category: string) => ({ type: "HA", weight: 1, value: 0, armor: { ac: 16, dexCap: 0, stealthDisadvantage: true, category } });
    const mail = better(armor("heavy"), 3);
    expect(mail.system).toMatchObject({ armor: { value: 16, magicalBonus: "3" }, rarities: ["legendary"], properties: ["stealthDisadvantage", "mgc"] });
    expect(mail.system).not.toHaveProperty("magicalBonus");
    expect(better(armor("shield"), 3).system).toMatchObject({ armor: { magicalBonus: "3" }, rarities: ["veryRare"] });
    expect(better({ type: "A", weight: 1, value: 0 }, 2)).toMatchObject({ type: "consumable", system: { type: { value: "ammo" }, magicalBonus: "2", rarities: ["rare"] } });
    expect(better({ type: "M", weight: 1, value: 0, weapon: { damage: "1d8", damageType: "S", properties: [], category: "martial" } }, 1).system).toMatchObject({ magicalBonus: "1", rarities: ["uncommon"] });
  });
  it("los lotes cuentan unidades", () => {
    const arrows = item({ name: "Flechas (20)", quantity: 1, entry: { ...GREATAXE, name: "Arrows (20)" } });
    expect(inventoryItem(arrows, doc("arrows"), ctx()).value.system.quantity).toBe(20);
  });
  it("arma sin pareja: un ataque con su daño", () => {
    const r = made({
      type: "M", weight: 3, value: 1500, rarity: "rare", attunement: true, bonuses: { attack: 1, damage: 1 },
      weapon: { damage: "1d8", damageType: "S", properties: ["V", "F"], category: "martial", mastery: "Sap|XPHB" },
    });
    expect(r).toMatchObject({
      type: "weapon", system: {
        type: { value: "martialM" }, damage: { base: { number: 1, denomination: 8, types: ["slashing"] } }, magicalBonus: 1, attunement: "required",
        mastery: "sap", weight: { value: 3, units: "lb" }, price: { value: 15, denomination: "gp" },
      },
    });
    expect((r.system.properties as string[]).sort()).toEqual(["fin", "mgc", "ver"]);
    expect(values(r.system.activities)).toMatchObject([{ type: "attack" }]);
  });
  it("armadura, contenedor y bonificadores de un objeto mágico", () => {
    expect(made({ type: "HA", weight: 55, value: 0, armor: { ac: 16, dexCap: 0, stealthDisadvantage: true, category: "heavy" } })).toMatchObject({
      type: "equipment", system: { type: { value: "heavy" }, armor: { value: 16, dex: 0 }, properties: ["stealthDisadvantage"] },
    });
    expect(made({ type: "G", weight: 5, value: 0, container: { weight: 30, volume: 1, items: [], weightless: false } })).toMatchObject({
      type: "container", system: { capacity: { weight: { value: 30, units: "lb" } } },
    });
    expect(made({ type: "RG", weight: 0, value: 0, bonuses: { ac: 1, setScores: { str: 19 } } }).effects).toMatchObject([{
      transfer: true, system: { changes: [
        { key: "system.attributes.ac.bonus", type: "add", value: 1 }, { key: "system.abilities.str.value", type: "upgrade", value: 19 },
      ] },
    }]);
  });
  it("objeto personalizado: nombre y notas como texto, nunca como HTML", () => {
    const r = inventoryItem(item({ entry: null, name: "Llave", notes: "<img src=x onerror=a()>", weight: 0.5 }), undefined, ctx());
    expect(r.value).toMatchObject({ type: "loot", name: "Llave", system: { weight: { value: 0.5, units: "lb" } } });
    expect((r.value.system.description as Rec).value).toBe("<p>&lt;img src=x onerror=a()&gt;</p>");
  });
  it("ataque a mano: con tirada si se entiende, y con su texto si no", () => {
    const attack = (damage: string) =>
      customItem({ instanceId: "c", kind: "attack", name: "Mordisco", range: "5 pies", hit: "+4", damage, notes: "" }, ctx());
    expect(values(attack("1d6+2 perforante").value.system.activities)).toMatchObject([{
      type: "attack", attack: { flat: true, bonus: "4" }, damage: { parts: [{ number: 1, denomination: 6, bonus: "2", types: ["piercing"] }] },
    }]);
    expect(attack("lo que diga el DM")).toMatchObject({ missing: ["textOnly"], value: { system: { activities: {} } } });
  });
  it("rasgo a mano: su HTML ya limpio", () => {
    const r = customItem({ instanceId: "c", kind: "feature", section: "otros", name: "Don", source: "DM", text: "<p>Hola</p>" }, ctx());
    expect(r.value).toMatchObject({ type: "feat", name: "Don", system: { description: { value: "<p>Hola</p>" } } });
  });
});
