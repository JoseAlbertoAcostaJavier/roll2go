import { describe, expect, it } from "vitest";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import { fingerprint } from "@/foundry-module/src/fingerprint";
import { matchAll } from "@/foundry-module/src/match/match";
import { buildPlan, DEFAULT_OPTIONS, type ImportOptions, type ImportPlan } from "@/foundry-module/src/plan";
import { snapshotOf, type ActorSnapshot } from "@/foundry-module/src/snapshot";
import { SECTIONS, type ItemSource, type Rec, type Section } from "@/foundry-module/src/types";
import type { FoundryExport } from "@/lib/shared/foundryExport";
import { build, wizard } from "../dnd2024/export/sample";
import { library } from "./library";

const ids = () => {
  let n = 0;
  return () => `n${String(++n).padStart(15, "0")}`;
};
const EMPTY = snapshotOf({ flags: {}, system: {}, items: [] });
const ALL = new Set<Section>(SECTIONS);
const AGAIN = new Set<Section>(SECTIONS.filter((s) => !["hp", "hitDice", "slots", "uses", "coins"].includes(s)));

async function planFor(data: FoundryExport, actor: ActorSnapshot = EMPTY, sections: ReadonlySet<Section> = ALL, options: Partial<ImportOptions> = {}) {
  const p = buildPlan({ data, matched: await matchAll(data, library), sections, options: { ...DEFAULT_OPTIONS, ...options }, actor, makeId: ids() });
  if ("blocked" in p) throw new Error(p.blocked);
  return p;
}

type Item = { id: string; type: string; name: string; flags: Rec; system: Rec; effects?: unknown[] };
/** La ficha como queda tras aplicar el plan: Foundry guarda lo enviado y el módulo apunta su huella. */
function applied(p: ImportPlan, before: Item[] = [], hp = { value: 0, max: 0, temp: 0 }, flags: Rec = {}, spells: Rec = {}): Item[] & { actor: Parameters<typeof snapshotOf>[0] } {
  const removed = new Set(p.remove);
  const byId = new Map(before.filter((i) => !removed.has(i.id)).map((i) => [i.id, i]));
  for (const s of [...p.create, ...p.update]) {
    const item = { id: String(s._id), type: s.type, name: s.name, system: structuredClone(s.system), effects: s.effects ?? [], flags: structuredClone(s.flags ?? {}) };
    (item.flags[MODULE_ID] as Rec).hash = fingerprint(item);
    byId.set(item.id, item);
  }
  const items = [...byId.values()] as Item[] & { actor: Parameters<typeof snapshotOf>[0] };
  items.actor = {
    flags: { [MODULE_ID]: { characterId: "c1", url: "http://r/c", updatedAt: "x", lines: p.lines, ...flags } },
    system: { attributes: { hp }, spells }, items,
  };
  return items;
}

const data = (levels = 2) => {
  const x = build(wizard({ levels: wizard().levels.slice(0, levels) }));
  return { ...x, character: { ...x.character, id: "c1" } };
};
const byName = (items: { name: string }[], name: string) => items.filter((i) => i.name === name);
const instanceOf = (i: ItemSource | Item) => (i.flags?.[MODULE_ID] as Rec).instanceId as string;

describe("reimportar", () => {
  it("la primera vez todo se crea, con su sección y su huella de lo enviado", async () => {
    const p = await planFor(data());
    expect(p.update).toEqual([]);
    expect(p.remove).toEqual([]);
    expect(p.create.length).toBe(p.items.length);
    for (const i of p.create) expect(i.flags?.[MODULE_ID]).toMatchObject({ section: expect.any(String), sent: expect.stringMatching(/^[0-9a-f]{8}$/) });
  });

  it("el mismo archivo dos veces no cambia nada, aunque los ids nuevos salgan al azar", async () => {
    const random = () => Math.random().toString(36).slice(2, 10).padEnd(16, "x");
    const first = buildPlan({ data: data(), matched: await matchAll(data(), library), sections: ALL, options: DEFAULT_OPTIONS, actor: EMPTY, makeId: random });
    if ("blocked" in first) throw new Error(first.blocked);
    const sheet = applied(first);
    const again = buildPlan({ data: data(), matched: await matchAll(data(), library), sections: ALL, options: DEFAULT_OPTIONS, actor: snapshotOf(sheet.actor), makeId: random });
    if ("blocked" in again) throw new Error(again.blocked);
    expect({ create: again.create, update: again.update, remove: again.remove, play: again.play }).toEqual({ create: [], update: [], remove: [], play: [] });
  });

  it("poner, cambiar y quitar la mejora de un arma la actualiza; dejarla igual, no", async () => {
    const axe = (bonus?: 1 | 2 | 3): FoundryExport => ({ ...data(), inventory: [{
      instanceId: "hacha", name: "Gran hacha", quantity: 1, equipped: false, attuned: false, container: null, notes: "", ...(bonus ? { bonus } : {}),
      entry: { kind: "item", key: "item:greataxe|xphb", bookId: "b", identifier: "greataxe", name: "Greataxe", nameEs: "Gran hacha", srd: true, data: { type: "M", weight: 7, value: 3000 } },
    }] });
    let sheet = applied(await planFor(axe()));
    const step = async (bonus?: 1 | 2 | 3) => {
      const p = await planFor(axe(bonus), snapshotOf(sheet.actor), AGAIN);
      sheet = applied(p, sheet);
      return [p.create.length, p.remove.length, ...p.update.map((i) => `${i.name} ${(i.system.rarities as string[] | undefined)?.join() ?? ""} ${i.system.magicalBonus ?? ""}`.trim())];
    };
    expect(await step(1)).toEqual([0, 0, "Gran hacha +1 uncommon 1"]);
    expect(await step(1)).toEqual([0, 0]);
    expect(await step(3)).toEqual([0, 0, "Gran hacha +3 veryRare 3"]);
    expect(await step()).toEqual([0, 0, "Gran hacha"]);
  });

  it("lo importado con una versión anterior recibe lo que falta en su marca, sin sustituirse, y solo una vez", async () => {
    const sheet = applied(await planFor(data()));
    const old = sheet.find((i) => i.type === "feat" && Array.isArray((i.flags[MODULE_ID] as Rec).owners))!;
    const { owners, source5e } = structuredClone(old.flags[MODULE_ID]) as Rec;
    for (const k of ["owners", "source5e"]) delete (old.flags[MODULE_ID] as Rec)[k];
    const p = await planFor(data(), snapshotOf(sheet.actor));
    expect(p.update).toEqual([]);
    expect(p.play).toEqual([{ _id: old.id, [`flags.${MODULE_ID}.owners`]: owners, ...(source5e ? { [`flags.${MODULE_ID}.source5e`]: source5e } : {}) }]);
  });

  it("lo automatizado que no cambia se queda; lo que cambia llega sin las marcas de la automatización", async () => {
    const sheet = applied(await planFor(data()));
    const item = sheet.find((i) => i.type === "feat")!;
    const mark = item.flags[MODULE_ID] as Rec;
    mark.automation = { source: "cpr", version: "1", flags: ["cat.automation", "midi-qol.b"] };
    Object.assign(item.flags, { cat: { automation: { source: "cpr" }, config: { a: 1 } }, "midi-qol": { b: 1 }, otro: { c: 1 } });
    item.system.activities = { cpr: { type: "utility" } };
    mark.hash = fingerprint(item);
    const same = await planFor(data(), snapshotOf(sheet.actor));
    expect({ create: same.create, update: same.update, remove: same.remove, play: same.play }).toEqual({ create: [], update: [], remove: [], play: [] });
    mark.sent = "otra cosa";
    const { update } = await planFor(data(), snapshotOf(sheet.actor));
    expect(update).toHaveLength(1);
    expect(update[0].flags).toMatchObject({ cat: { config: { a: 1 } }, otro: { c: 1 } });
    expect(update[0].flags!.cat).not.toHaveProperty("automation");
    expect(update[0].flags).not.toHaveProperty("midi-qol");
    expect(update[0].flags![MODULE_ID]).not.toHaveProperty("automation");
  });

  it("lo que el jugador quitó en CAT no se vuelve a automatizar aunque el objeto cambie", async () => {
    const sheet = applied(await planFor(data()));
    const mark = sheet.find((i) => i.type === "feat")!.flags[MODULE_ID] as Rec;
    Object.assign(mark, { automation: { source: "cpr", version: "1", flags: [] }, sent: "otra cosa" });
    const { update } = await planFor(data(), snapshotOf(sheet.actor));
    expect(update[0].flags![MODULE_ID]).toMatchObject({ automation: { source: "cpr" } });
  });

  it("si se cerró la página mientras se automatizaba, el objeto se reconoce y no se duplica", async () => {
    const sheet = applied(await planFor(data()));
    const [cut, done] = sheet.filter((i) => i.type === "feat");
    const automating = { [cut.id]: cut.flags[MODULE_ID], [done.id]: done.flags[MODULE_ID] };
    cut.flags = { cat: { automation: { source: "cpr" } } };
    // Este llegó a recibir su marca, pero no su huella nueva: no es una edición del jugador
    done.system = { ...done.system, activities: { cpr: { type: "utility" } } };
    const flags = { ...(sheet.actor.flags[MODULE_ID] as Rec), automating };
    const p = await planFor(data(), snapshotOf({ ...sheet.actor, flags: { [MODULE_ID]: flags } }));
    expect(p.create).toEqual([]);
    expect(p.remove).toEqual([]);
    expect(p.update.map((i) => i._id).sort()).toEqual([cut.id, done.id].sort());
    expect(p.warnings).not.toContain("handMade");
  });

  it("un rasgo repetido (#2) conserva su objeto al subir de nivel", async () => {
    const repeated = (levels: number) => {
      const x = data(levels);
      const feat = x.entries.find((e) => e.kind === "feat")!;
      x.entries.push({ ...feat, instanceId: `${feat.instanceId}#2` });
      return x;
    };
    const sheet = applied(await planFor(repeated(1)));
    const second = sheet.find((i) => instanceOf(i).endsWith("#2"))!;
    const p = await planFor(repeated(2), snapshotOf(sheet.actor), AGAIN);
    expect(p.items.find((i) => instanceOf(i).endsWith("#2"))!._id).toBe(second.id);
    expect(p.remove).not.toContain(second.id);
  });

  it("un objeto que cambia de tipo se quita y se crea con el mismo id", async () => {
    const x = data();
    x.inventory.push({ instanceId: "linea1", entry: null, name: "Hacha", quantity: 1, equipped: false, attuned: false, container: null, notes: "", weight: 2, equippable: false });
    const sheet = applied(await planFor(x));
    const axe = sheet.find((i) => i.name === "Hacha")!;
    axe.type = "weapon";
    Object.assign(axe.system, { quantity: 4 });
    (axe.flags[MODULE_ID] as Rec).sent = "00000000";
    const p = await planFor(x, snapshotOf(sheet.actor), AGAIN);
    expect(p.remove).toContain(axe.id);
    const made = p.create.find((i) => i._id === axe.id)!;
    expect(made.type).not.toBe("weapon");
    expect(made.system.quantity).toBe(4);
    // Editado a mano: se conserva, como cualquier otro
    (axe.system as Rec).description = { value: "mía" };
    expect((await planFor(x, snapshotOf(sheet.actor), AGAIN)).remove).not.toContain(axe.id);
  });

  it("el mismo archivo dos veces no cambia nada", async () => {
    const first = applied(await planFor(data()));
    const again = await planFor(data(), snapshotOf(first.actor), ALL);
    expect({ create: again.create, update: again.update, remove: again.remove }).toEqual({ create: [], update: [], remove: [] });
  });

  it("al subir de nivel: la clase se actualiza con su id, lo nuevo se crea y lo demás no se toca", async () => {
    const first = await planFor(data(1));
    const sheet = applied(first);
    const p = await planFor(data(2), snapshotOf(sheet.actor), AGAIN);
    const cls = sheet.find((i) => i.type === "class")!;
    expect(p.update.map((i) => i._id)).toContain(cls.id);
    expect(p.create.every((i) => !sheet.some((s) => s.id === i._id))).toBe(true);
    const kept = sheet.filter((i) => i.type === "spell");
    for (const s of kept) expect(p.update.map((i) => i._id)).not.toContain(s.id);
  });

  it("lo que ya existe conserva su id aunque cambie", async () => {
    const sheet = applied(await planFor(data(1)));
    const p = await planFor(data(2), snapshotOf(sheet.actor), AGAIN);
    for (const i of p.items) {
      const before = sheet.find((s) => instanceOf(s) === instanceOf(i));
      if (before) expect(i._id).toBe(before.id);
    }
  });

  it("un rasgo editado a mano se conserva y se dice; la clase se actualiza aunque esté editada", async () => {
    const sheet = applied(await planFor(data(1)));
    const feature = sheet.find((i) => i.type === "feat" && byName(sheet, i.name).length === 1)!;
    const cls = sheet.find((i) => i.type === "class")!;
    for (const i of [feature, cls]) {
      (i.system.description as Rec).value = "<p>Mío</p>";
      // Como si Roll2Go los hubiera cambiado desde la última vez
      (i.flags[MODULE_ID] as Rec).sent = "00000000";
    }
    const changed = data(1);
    const p = await planFor(changed, snapshotOf(sheet.actor), AGAIN);
    expect(p.update.map((i) => i._id)).toContain(cls.id);
    expect(p.update.map((i) => i._id)).not.toContain(feature.id);
    expect(p.changes).toContainEqual(expect.objectContaining({ kind: "keepEdited", name: feature.name }));
    const overwrite = await planFor(changed, snapshotOf(sheet.actor), AGAIN, { keepEdited: false });
    expect(overwrite.update.map((i) => i._id)).toContain(feature.id);
  });

  it("un conjuro que ya no está se quita; un objeto que ya no está se conserva, salvo con su opción", async () => {
    const x = data();
    x.inventory.push({ instanceId: "linea1", entry: null, name: "Cuerda", quantity: 1, equipped: false, attuned: false, container: null, notes: "", weight: 1, equippable: false });
    const sheet = applied(await planFor(x));
    const later = data();
    later.spells = later.spells.filter((s) => s.name !== later.spells[0].name);
    const p = await planFor(later, snapshotOf(sheet.actor), AGAIN);
    const gone = sheet.find((i) => i.type === "spell" && i.name === byName(sheet, i.name)[0].name && !later.spells.some((s) => instanceOf(i) === s.instanceId))!;
    expect(p.remove).toContain(gone.id);
    const rope = sheet.find((i) => i.name === "Cuerda")!;
    expect(p.remove).not.toContain(rope.id);
    expect(p.changes).toContainEqual(expect.objectContaining({ kind: "keepMissing", name: "Cuerda" }));
    expect((await planFor(later, snapshotOf(sheet.actor), AGAIN, { removeMissing: true })).remove).toContain(rope.id);
  });

  it("un objeto borrado en Foundry no vuelve, salvo con su opción", async () => {
    const x = data();
    x.inventory.push({ instanceId: "linea1", entry: null, name: "Cuerda", quantity: 1, equipped: false, attuned: false, container: null, notes: "", weight: 1, equippable: false });
    const sheet = applied(await planFor(x));
    const without = sheet.filter((i) => i.name !== "Cuerda") as typeof sheet;
    without.actor = { ...sheet.actor, items: without };
    const p = await planFor(x, snapshotOf(without.actor), AGAIN);
    expect(byName(p.create, "Cuerda")).toEqual([]);
    expect(p.changes).toContainEqual(expect.objectContaining({ kind: "skipDeleted", name: "Cuerda" }));
    expect(byName((await planFor(x, snapshotOf(without.actor), AGAIN, { restoreDeleted: true })).create, "Cuerda")).toHaveLength(1);
  });

  it("un objeto que se envió desde Foundry se queda como está en Foundry; solo se apunta su huella", async () => {
    const x = data();
    x.inventory.push({ instanceId: "linea1", entry: null, name: "Gema", quantity: 3, equipped: false, attuned: false, container: null, notes: "", weight: 0.5, equippable: false });
    const sheet = applied(await planFor(data()));
    const gem = { id: "gema000000000001", type: "loot", name: "Gema brillante", system: { quantity: 3 }, flags: { [MODULE_ID]: { instanceId: "linea1", section: "gear", pushed: true } } };
    const withGem = [...sheet, gem] as typeof sheet;
    withGem.actor = { ...sheet.actor, items: withGem };
    const p = await planFor(x, snapshotOf(withGem.actor), AGAIN);
    expect(p.create.map((i) => i.name)).not.toContain("Gema");
    expect(p.update.map((i) => i._id)).not.toContain(gem.id);
    expect(p.play.map((i) => i._id)).not.toContain(gem.id);
    expect(p.remove).not.toContain(gem.id);
    // Tampoco si desaparece de Roll2Go y se pide quitar lo que falta: es del jugador
    expect((await planFor(data(), snapshotOf(withGem.actor), AGAIN, { removeMissing: true })).remove).not.toContain(gem.id);
  });

  it("con dos copias de un objeto importado, la primera es la importada y la otra no se toca", async () => {
    const sheet = applied(await planFor(data()));
    const copy = { ...structuredClone(sheet.find((i) => i.type === "feat")!), id: "copia00000000001" };
    const both = [...sheet, copy] as typeof sheet;
    both.actor = { ...sheet.actor, items: both };
    const s = snapshotOf(both.actor);
    expect([...s.items.values()].map((i) => i.id)).not.toContain(copy.id);
    expect(s.handMade).toBe(true);
  });

  it("un objeto recibido de otro personaje no es de esta importación", async () => {
    const sheet = applied(await planFor(data()));
    const loot = { id: "ajeno00000000001", type: "loot", name: "Ajeno", system: {}, flags: { [MODULE_ID]: { instanceId: "de-otro", section: "gear", sent: "x" } } };
    const withLoot = [...sheet, loot] as typeof sheet;
    withLoot.actor = { ...sheet.actor, items: withLoot };
    expect((await planFor(data(), snapshotOf(withLoot.actor), AGAIN, { removeMissing: true })).remove).not.toContain(loot.id);
  });

  it("en el inventario mandan la cantidad, el equipo y el contenedor de Foundry", async () => {
    const x = data();
    x.inventory.push({ instanceId: "linea1", entry: null, name: "Cuerda", quantity: 1, equipped: false, attuned: false, container: null, notes: "", weight: 1, equippable: true });
    const sheet = applied(await planFor(x));
    const rope = sheet.find((i) => i.name === "Cuerda")!;
    Object.assign(rope.system, { quantity: 5, equipped: true });
    x.inventory[x.inventory.length - 1] = { ...x.inventory[x.inventory.length - 1], weight: 2 };
    const p = await planFor(x, snapshotOf(sheet.actor), AGAIN);
    expect(p.update.find((i) => i._id === rope.id)?.system).toMatchObject({ quantity: 5, equipped: true });
  });

  it("sin «Usos gastados», lo gastado en Foundry se queda, sin pasar del nuevo máximo", async () => {
    const x = data();
    const sheet = applied(await planFor(x));
    const withUses = sheet.find((i) => i.type !== "spell" && Number((i.system.uses as Rec | undefined)?.max) > 0)!;
    (withUses.system.uses as Rec).spent = 99;
    const p = await planFor(x, snapshotOf(sheet.actor), AGAIN);
    const later = p.items.find((i) => i._id === withUses.id)!;
    expect((later.system.uses as Rec).spent).toBe(Number((later.system.uses as Rec).max));
  });

  it("sin «PG» se conserva el daño; con «PG», manda Roll2Go", async () => {
    const sheet = applied(await planFor(data()), [], { value: 30, max: 42, temp: 5 });
    expect((await planFor(data(), snapshotOf(sheet.actor), AGAIN)).keepDamage).toBe(12);
    expect((await planFor(data(), snapshotOf(sheet.actor), ALL)).keepDamage).toBeNull();
  });

  it("sin «Espacios gastados» se conservan los gastados, no los que quedan", async () => {
    const spells = { spell1: { value: 0, max: 2 }, spell2: { value: 1, max: 1 }, pact: { value: 0, max: 0 } };
    const sheet = applied(await planFor(data()), [], undefined, {}, spells);
    expect((await planFor(data(), snapshotOf(sheet.actor), AGAIN)).keepSlotsUsed).toEqual({ spell1: 2, spell2: 0 });
    expect((await planFor(data(), snapshotOf(sheet.actor), ALL)).keepSlotsUsed).toBeNull();
  });

  it("conjuros preparados: de Roll2Go por defecto, o los de Foundry con la opción", async () => {
    const sheet = applied(await planFor(data()));
    const spell = sheet.find((i) => i.type === "spell" && i.system.prepared === 0)!;
    spell.system.prepared = 1;
    expect((await planFor(data(), snapshotOf(sheet.actor), AGAIN, { usePrepared: false })).items.find((i) => i._id === spell.id)!.system.prepared).toBe(1);
    const p = await planFor(data(), snapshotOf(sheet.actor), AGAIN);
    // Solo cambia lo preparado: se escribe solo eso, aunque el conjuro esté editado
    expect(p.update.map((i) => i._id)).not.toContain(spell.id);
    expect(p.play).toContainEqual({ _id: spell.id, "system.prepared": 0 });
    expect((await planFor(data(), snapshotOf(sheet.actor), AGAIN, { usePrepared: false })).play).toEqual([]);
  });

  it("con «Usos gastados» marcada, un cambio solo en lo gastado también se escribe", async () => {
    const sheet = applied(await planFor(data()));
    const withUses = sheet.find((i) => i.type !== "spell" && Number((i.system.uses as Rec | undefined)?.max) > 0)!;
    (withUses.system.uses as Rec).spent = 1;
    const p = await planFor(data(), snapshotOf(sheet.actor), new Set<Section>([...AGAIN, "uses"]));
    expect(p.play).toContainEqual({ _id: withUses.id, "system.uses.spent": 0 });
  });

  it("un icono genérico de antes se cambia por el de su tipo", async () => {
    const sheet = applied(await planFor(data(1)));
    const cls = sheet.find((i) => i.type === "class")! as Item & { img?: string };
    cls.img = "icons/svg/item-bag.svg";
    const p = await planFor(data(2), snapshotOf(sheet.actor), AGAIN);
    expect(p.update.find((i) => i.type === "class")!.img).toMatch(/^icons\/wizard\.webp$/);
  });
  it("lo que no está en el compendio lleva el icono de su tipo", async () => {
    const x = data(1);
    x.entries.push({ ...x.entries.find((e) => e.kind === "feat")!, instanceId: "raro", name: "Nada", nameEs: null });
    const [raro] = (await planFor(x)).items.filter((i) => instanceOf(i) === "raro");
    expect(raro.img).toBe("systems/dnd5e/icons/svg/items/feature.svg");
  });
  it("al actualizar se conservan las marcas de otros módulos y el icono puesto en Foundry", async () => {
    const sheet = applied(await planFor(data(1)));
    const cls = sheet.find((i) => i.type === "class")!;
    cls.flags = { ...cls.flags, "tidy5e-sheet": { section: "Mía" }, dnd5e: { ...(cls.flags.dnd5e as Rec), other: 1 } };
    (cls as Item & { img?: string }).img = "mi/icono.webp";
    const p = await planFor(data(2), snapshotOf(sheet.actor), AGAIN);
    const updated = p.update.find((i) => i._id === cls.id)!;
    expect(updated.flags).toMatchObject({ "tidy5e-sheet": { section: "Mía" }, dnd5e: { other: 1 } });
    expect(updated.img).toBe("mi/icono.webp");
  });

  it("un objeto no puede quedar dentro de un contenedor que no va a existir", async () => {
    const x = data();
    x.inventory.push(
      { instanceId: "bolsa", entry: null, name: "Bolsa", quantity: 1, equipped: false, attuned: false, container: null, notes: "", weight: 1, equippable: false },
      { instanceId: "gema", entry: null, name: "Gema", quantity: 1, equipped: false, attuned: false, container: null, notes: "", weight: 0, equippable: false },
    );
    const sheet = applied(await planFor(x));
    const bag = sheet.find((i) => i.name === "Bolsa")!;
    const gem = sheet.find((i) => i.name === "Gema")!;
    gem.system.container = bag.id;
    const later = { ...x, inventory: x.inventory.filter((i) => i.instanceId !== "bolsa").map((i) => (i.instanceId === "gema" ? { ...i, weight: 1 } : i)) };
    const p = await planFor(later, snapshotOf(sheet.actor), AGAIN, { removeMissing: true });
    expect(p.remove).toContain(bag.id);
    expect(p.update.find((i) => i._id === gem.id)?.system.container).toBeNull();
  });

  it("con una casilla sin marcar, nada de esa parte se crea, cambia ni quita", async () => {
    const sheet = applied(await planFor(data()));
    const p = await planFor(data(1), snapshotOf(sheet.actor), new Set<Section>(["spells"]));
    const touched = [...p.create, ...p.update].map((i) => i.type);
    expect(touched.every((t) => t === "spell")).toBe(true);
    const removed = sheet.filter((i) => p.remove.includes(i.id));
    expect(removed.every((i) => i.type === "spell")).toBe(true);
  });

  it("lo que no puso el módulo no se toca nunca y se avisa", async () => {
    const sheet = applied(await planFor(data()));
    const loot = { id: "loot00000000000a", type: "loot", name: "Botín", system: {}, flags: {} };
    const withLoot = [...sheet, loot] as typeof sheet;
    withLoot.actor = { ...sheet.actor, items: withLoot };
    const p = await planFor(data(), snapshotOf(withLoot.actor), AGAIN, { removeMissing: true });
    expect(p.remove).not.toContain(loot.id);
    expect(p.warnings).toContain("handMade");
  });

  it("ficha de otro personaje: bloqueada; clase puesta a mano y «Clases» marcada: bloqueada; importación cortada: aviso", async () => {
    const sheet = applied(await planFor(data()));
    const other = { ...data(), character: { ...data().character, id: "otro" } };
    const blocked = (d: FoundryExport, s: ActorSnapshot, sections = AGAIN) =>
      matchAll(d, library).then((matched) => buildPlan({ data: d, matched, sections, options: DEFAULT_OPTIONS, actor: s, makeId: ids() }));
    expect(await blocked(other, snapshotOf(sheet.actor))).toEqual({ blocked: "otherCharacter" });
    const handClass = { flags: {}, system: {}, items: [{ id: "c", type: "class", name: "Wizard", system: { identifier: "wizard" }, flags: {} }] };
    expect(await blocked(data(), snapshotOf(handClass))).toEqual({ blocked: "hasClass" });
    expect(await blocked(data(), snapshotOf(handClass), new Set<Section>(["spells"]))).not.toHaveProperty("blocked");
    const cut = applied(await planFor(data()), [], undefined, { pending: true });
    expect((await planFor(data(), snapshotOf(cut.actor), AGAIN)).warnings).toContain("interrupted");
  });
});
