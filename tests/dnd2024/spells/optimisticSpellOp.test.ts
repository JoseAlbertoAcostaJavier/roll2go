import { describe, expect, it } from "vitest";
import type { CasterBlock, SpellsSummary } from "@/lib/rules/dnd2024/derive";
import { optimisticSpellOp } from "@/lib/rules/dnd2024/spells/optimisticSpellOp";

const ref = (key: string) => ({ book: "xphb", key });
const named = (key: string) => ({ ref: ref(key), name: key });
const block: CasterBlock = {
  class: ref("class:wizard|xphb"), name: "Mago", ability: "int", mode: "spellbook", dc: 13, attack: 5,
  cantripLimit: 3, preparedLimit: 2, maxSpellLevel: 1, known: [], cantrips: [],
  prepared: [ref("spell:shield|xphb")],
  spellbook: [named("spell:shield|xphb"), named("spell:sleep|xphb"), named("spell:grease|xphb")],
  always: [],
  limited: [{ key: "free:x", spell: named("spell:sleep|xphb"), origin: "Dote", max: 1, used: 0 }],
} as CasterBlock;
const state: SpellsSummary = { blocks: [block], slots: { levels: { "1": 2 }, pact: null }, used: {}, limitedUsed: {}, other: [] };

describe("optimisticSpellOp", () => {
  it("prepara y deja de preparar al momento", () => {
    const on = optimisticSpellOp(state, { op: "prepare", class: block.class, ref: ref("spell:sleep|xphb") })!;
    expect(on.blocks[0].prepared.map((r) => r.key)).toEqual(["spell:shield|xphb", "spell:sleep|xphb"]);
    const off = optimisticSpellOp(on, { op: "unprepare", class: block.class, ref: ref("spell:shield|xphb") })!;
    expect(off.blocks[0].prepared.map((r) => r.key)).toEqual(["spell:sleep|xphb"]);
  });

  it("no pasa del límite de preparados", () => {
    const full = optimisticSpellOp(state, { op: "prepare", class: block.class, ref: ref("spell:sleep|xphb") })!;
    const over = optimisticSpellOp(full, { op: "prepare", class: block.class, ref: ref("spell:grease|xphb") })!;
    expect(over.blocks[0].prepared).toHaveLength(2);
  });

  it("gasta espacios y usos limitados", () => {
    expect(optimisticSpellOp(state, { op: "slot", level: "1", used: 1 })!.used).toEqual({ "1": 1 });
    const lim = optimisticSpellOp(state, { op: "limited", key: "free:x", used: 1 })!;
    expect(lim.limitedUsed["free:x"]).toBe(1);
    expect(lim.blocks[0].limited[0].used).toBe(1);
  });

  it("las operaciones que no se pueden adelantar esperan al servidor", () => {
    expect(optimisticSpellOp(state, { op: "copy", ref: ref("spell:grease|xphb") })).toBeNull();
  });
});
