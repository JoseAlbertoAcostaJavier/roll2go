import { describe, expect, it } from "vitest";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import { matchAll } from "@/foundry-module/src/match/match";
import { buildPlan, DEFAULT_OPTIONS } from "@/foundry-module/src/plan";
import { nextSynced, pushLines, pushState, type PushActor } from "@/foundry-module/src/push";
import { snapshotOf } from "@/foundry-module/src/snapshot";
import { SECTIONS, type Rec } from "@/foundry-module/src/types";
import type { FoundryExport } from "@/lib/shared/foundryExport";
import { build, CLASS, wizard } from "../dnd2024/export/sample";
import { library } from "./library";

const ids = () => {
  let n = 0;
  return () => `n${String(++n).padStart(15, "0")}`;
};

/** El personaje exportado e importado en una ficha de Foundry, con los valores que calcula dnd5e puestos a mano. */
async function imported(): Promise<{ data: FoundryExport; actor: PushActor }> {
  const s = wizard();
  s.inventory.items.push({ id: "cuerda", ref: null, name: "Cuerda", quantity: 2, equipped: false, notes: "", weight: 5 });
  const data = build(s);
  data.state.hitDiceUsed = { [CLASS]: 1 };
  data.coins = { cp: 0, sp: 0, ep: 0, gp: 15, pp: 0 };
  const empty = snapshotOf({ flags: {}, system: {}, items: [] });
  const p = buildPlan({ data, matched: await matchAll(data, library), sections: new Set(SECTIONS), options: DEFAULT_OPTIONS, actor: empty, makeId: ids() });
  if ("blocked" in p) throw new Error(p.blocked);
  const items = p.create.map((i) => ({ id: String(i._id), type: i.type, name: i.name, flags: structuredClone(i.flags ?? {}), system: structuredClone(i.system) }));
  const level1 = data.expected.slots.levels["1"];
  const actor: PushActor = {
    flags: { [MODULE_ID]: { characterId: data.character.id, updatedAt: data.character.updatedAt, lines: p.lines } },
    system: {
      attributes: { hp: { value: data.state.hp.current, max: data.expected.hpMax, temp: data.state.hp.temp }, inspiration: data.state.inspiration, exhaustion: data.state.exhaustion },
      currency: { ...data.coins }, details: { xp: { value: data.state.xp } },
      spells: { spell1: { value: level1 - (data.state.slotsUsed["1"] ?? 0), max: level1 } },
    },
    statuses: [...data.state.conditions], items,
  };
  return { data, actor };
}
const lines = (x: Awaited<ReturnType<typeof imported>>) => pushLines(x.actor, x.data, snapshotOf(x.actor));
const item = (actor: PushActor, name: string) => actor.items.find((i) => i.name === name)!;

describe("pushLines", () => {
  it("una ficha recién importada no tiene nada que devolver", async () => {
    expect(lines(await imported())).toEqual([]);
  });

  it("PG, inspiración, agotamiento, estados, monedas y PX", async () => {
    const x = await imported();
    const sys = x.actor.system as Rec & { attributes: Rec & { hp: Rec }; currency: Rec; details: { xp: Rec } };
    Object.assign(sys.attributes.hp, { value: 2, temp: 4 });
    Object.assign(sys.attributes, { inspiration: true, exhaustion: 1 });
    sys.currency.gp = 10;
    sys.details.xp.value = 900;
    x.actor.statuses = ["poisoned", "bleeding"];
    const changes = lines(x).map((l) => l.change);
    expect(changes).toEqual(expect.arrayContaining([
      { kind: "hp", current: 2, temp: 4 }, { kind: "inspiration", value: true }, { kind: "exhaustion", level: 1 },
      { kind: "condition", key: "poisoned", active: true }, { kind: "coins", coins: { cp: 0, sp: 0, ep: 0, gp: 10, pp: 0 } },
      { kind: "xp", value: 900 },
    ]));
    // «bleeding» no existe en Roll2Go: no se envía
    expect(changes.some((c) => c.kind === "condition" && c.key === "bleeding")).toBe(false);
  });

  it("un estado que solo está en Roll2Go sale sin marcar: al importar no se traen", async () => {
    const x = await imported();
    x.data.state.conditions = ["prone"];
    expect(lines(x)).toMatchObject([{ checked: false, change: { kind: "condition", key: "prone", active: false } }]);
  });

  it("equipado y sintonizado van como claves, para escribirlos en el idioma de cada uno", async () => {
    const x = await imported();
    x.data.inventory.find((i) => i.instanceId === "cuerda")!.canEquip = true;
    item(x.actor, "Cuerda").type = "equipment";
    item(x.actor, "Cuerda").system.equipped = true;
    expect(lines(x)[0]).toMatchObject({ from: "×2", to: "×2", toTags: ["equipped"] });
  });

  it("bajar los PX en Foundry no se propone", async () => {
    const x = await imported();
    x.data.state.xp = 500;
    expect(lines(x).some((l) => l.change.kind === "xp")).toBe(false);
  });

  it("espacios, dados de golpe, usos y preparados", async () => {
    const x = await imported();
    ((x.actor.system as Rec).spells as Rec).spell1 = { value: 1, max: 2 };
    const cls = x.actor.items.find((i) => i.type === "class")!;
    (cls.system.hd as Rec).spent = 0;
    const withUse = x.actor.items.find((i) => (i.flags[MODULE_ID] as Rec).useKey)!;
    (withUse.system.uses as Rec).spent = 1;
    const spell = x.actor.items.find((i) => i.type === "spell" && i.system.prepared === 0 && i.system.method === "spell")!;
    spell.system.prepared = 1;
    const changes = lines(x).map((l) => l.change);
    expect(changes).toEqual(expect.arrayContaining([
      { kind: "slot", level: "1", used: 1 }, { kind: "hitDice", classId: CLASS, used: 0 },
      { kind: "featureUse", key: (withUse.flags[MODULE_ID] as Rec).useKey, used: 1 },
      { kind: "prepare", caster: CLASS, spell: { book: expect.any(String), key: expect.stringMatching(/^spell:/) }, prepared: true },
    ]));
  });

  it("equipo: cambio, quitado (sin marcar) y añadido a mano", async () => {
    const x = await imported();
    item(x.actor, "Cuerda").system.quantity = 1;
    x.actor.items.push({ id: "foundryGema00001", type: "loot", name: "Gema", flags: {}, system: { quantity: 3, weight: { value: 0.5 } } });
    const all = lines(x);
    expect(all.find((l) => l.change.kind === "itemUpdate")).toMatchObject({ checked: true, change: { kind: "itemUpdate", line: "cuerda", quantity: 1 } });
    expect(all.find((l) => l.change.kind === "itemAdd")).toMatchObject({ checked: true, change: { temp: "foundryGema00001", name: "Gema", quantity: 3, weight: 0.5, ref: null } });
    x.actor.items = x.actor.items.filter((i) => i.name !== "Cuerda");
    expect(lines(x).find((l) => l.change.kind === "itemRemove")).toMatchObject({ checked: false, change: { kind: "itemRemove", line: "cuerda" } });
  });

  it("flechas por paquetes: se comparan y se envían paquetes", async () => {
    const x = await imported();
    const line = x.data.inventory.find((i) => i.instanceId === "cuerda")!;
    Object.assign(line, { quantity: 1, entry: { ...x.data.entries[0], kind: "item", name: "Arrows (20)" } });
    const arrows = item(x.actor, "Cuerda");
    arrows.system.quantity = 20;
    expect(lines(x)).toEqual([]);
    arrows.system.quantity = 7;
    expect(lines(x)).toEqual([]);
    arrows.system.quantity = 27;
    expect(lines(x)[0]).toMatchObject({ from: "×20", to: "×27", change: { quantity: 2 } });
  });

  it("lo que Roll2Go no admite no se propone: PG de más, equipar lo que no se equipa, preparar lo que no se prepara", async () => {
    const x = await imported();
    ((x.actor.system.attributes as Rec).hp as Rec).value = x.data.expected.hpMax + 5;
    x.data.state.hp.current = x.data.expected.hpMax;
    item(x.actor, "Cuerda").type = "equipment";
    item(x.actor, "Cuerda").system.equipped = true;
    for (const s of x.data.spells) delete s.canPrepare;
    x.actor.items.find((i) => i.type === "spell" && i.system.prepared === 0)!.system.prepared = 1;
    expect(lines(x)).toEqual([]);
  });

  it("cargas de objetos y lanzamientos gratis también vuelven", async () => {
    const x = await imported();
    x.data.inventory.find((i) => i.instanceId === "cuerda")!.uses = { max: 7, used: 0, kind: "charges" };
    item(x.actor, "Cuerda").system.uses = { max: "7", spent: 3 };
    const free = x.data.spells[0];
    free.uses = { max: 1, used: 0, key: "innate:x" };
    const spell = x.actor.items.find((i) => (i.flags[MODULE_ID] as Rec).instanceId === free.instanceId)!;
    spell.system.uses = { max: "1", spent: 1 };
    expect(lines(x).map((l) => l.change)).toEqual(expect.arrayContaining([
      { kind: "itemUpdate", line: "cuerda", used: 3 }, { kind: "spellUse", key: free.uses!.key, used: 1 },
    ]));
  });

  it("un objeto duplicado en Foundry, o recibido de otro personaje importado, es nuevo", async () => {
    const x = await imported();
    x.actor.items.push({ ...structuredClone(item(x.actor, "Cuerda")), id: "copia00000000001" });
    x.actor.items.push({ id: "ajeno00000000001", type: "loot", name: "Anillo ajeno", flags: { [MODULE_ID]: { instanceId: "linea-de-otro" } }, system: { quantity: 1 } });
    expect(lines(x).map((l) => l.change)).toMatchObject([
      { kind: "itemAdd", temp: "copia00000000001" }, { kind: "itemAdd", temp: "ajeno00000000001" },
    ]);
  });

  it("lo que cambió en la web sale sin marcar y avisado; lo de la mesa, marcado", async () => {
    const x = await imported();
    const synced = nextSynced(pushState(x.actor, x.data, snapshotOf(x.actor)), null);
    (x.actor.flags[MODULE_ID] as Rec).synced = JSON.stringify(synced);
    x.data.coins.gp = 99;                                              // web
    ((x.actor.system.details as Rec).xp as Rec).value = 300;           // mesa
    x.data.state.hp.current = 1;                                       // los dos
    ((x.actor.system.attributes as Rec).hp as Rec).value = 3;
    const by = (s: string) => lines(x).find((l) => l.section === s)!;
    expect(by("coins")).toMatchObject({ checked: false, web: true });
    expect(by("xp")).toMatchObject({ checked: true, web: false });
    expect(by("hp")).toMatchObject({ checked: false, web: true });
  });

  it("sin datos de la última vez, solo se marca si Roll2Go no ha cambiado desde la importación", async () => {
    const x = await imported();
    x.data.character.updatedAt = "2030-01-01T00:00:00.000Z";
    (x.actor.system.currency as Rec).gp = 1;
    expect(lines(x)[0]).toMatchObject({ checked: false, web: true });
  });

  it("reimportar sin monedas no hace olvidar que cambiaron en la mesa; lo que no se quiso enviar deja de salir marcado", async () => {
    const x = await imported();
    const state = () => pushState(x.actor, x.data, snapshotOf(x.actor));
    const first = nextSynced(state(), null);
    (x.actor.system.currency as Rec).gp = 1;
    x.actor.items.push({ id: "gema000000000001", type: "loot", name: "Gema", flags: {}, system: { quantity: 1 } });
    (x.actor.flags[MODULE_ID] as Rec).synced = JSON.stringify(nextSynced(state(), first));
    expect(lines(x).map((l) => l.checked)).toEqual([true, true]);
    const ids = new Set(lines(x).map((l) => l.id));
    (x.actor.flags[MODULE_ID] as Rec).synced = JSON.stringify(nextSynced(state(), first, ids));
    expect(lines(x).map((l) => l.checked)).toEqual([false, false]);
  });

  it("lo que no es inventario y no puso el módulo (una nota, un rasgo) no se envía", async () => {
    const x = await imported();
    x.actor.items.push({ id: "nota000000000001", type: "feat", name: "Nota", flags: {}, system: {} });
    expect(lines(x)).toEqual([]);
  });
});
