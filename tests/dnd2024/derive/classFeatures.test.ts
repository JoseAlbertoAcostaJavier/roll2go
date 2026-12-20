// Rasgos de clase y subclase y dones épicos que cambian valores derivados (velocidad, PG y salvaciones). Los mismos
// valores van al `expected` del exportador a Foundry.
import { describe, expect, it } from "vitest";
import { derive } from "@/lib/rules/dnd2024/derive";
import type { Choice, Dnd2024Sheet, Dnd2024SheetV2, LevelEntry } from "@/lib/rules/dnd2024/sheet/sheet";
import { upgradeSheet } from "@/lib/rules/dnd2024/sheet/upgrade";
import { buildCatalog, ref } from "../fixtureCatalog";

const base = (cls: string): Dnd2024Sheet => ({
  version: 1,
  species: { ref: ref("species:elf|xphb"), name: "Elfo" },
  lineage: { ref: ref("lineage:drow|xphb"), name: "Drow" },
  background: { ref: ref("background:acolyte|xphb"), name: "Acólito", abilities: { wis: 2, int: 1 }, equipment: "A" },
  classes: [{ ref: ref(`class:${cls}|xphb`), name: cls, level: 1, subclass: null, skills: [], equipment: "A" }],
  abilityMethod: "standard",
  baseAbilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
  rolls: null,
  speciesChoices: { skills: [], size: null },
  alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
  hp: { max: null, current: null, temp: 0 },
});

/**
 * Personaje de `level` niveles en una sola clase; `subclass` (nombre de la clave) se elige en el nivel 3 y `extra`
 * añade elecciones por nivel total.
 */
function character(cls: string, level: number, opts: {
  subclass?: string; extra?: Record<number, Choice[]>; edit?: (s: Dnd2024Sheet) => void;
} = {}) {
  const entries = buildCatalog([`class-${cls}.json`]);
  const s1 = base(cls);
  opts.edit?.(s1);
  let i = 0;
  const s: Dnd2024SheetV2 = upgradeSheet(s1, entries, () => `id${++i}`);
  for (let n = 2; n <= level; n++) {
    s.levels.push({ ...s.levels[0], n, classLevel: n, hp: { method: "average", value: 5 }, choices: [] } satisfies LevelEntry);
  }
  if (opts.subclass && level >= 3) {
    s.levels[2].choices.push({
      type: "subclass", source: "subclass",
      value: { ref: ref(`subclass:${opts.subclass}|${cls}|xphb`), name: opts.subclass },
    });
  }
  for (const [n, choices] of Object.entries(opts.extra ?? {})) s.levels[Number(n) - 1].choices.push(...choices);
  return { s, entries, d: derive(s, entries) };
}

const saves = (d: ReturnType<typeof derive>) => Object.fromEntries(d.saves.map((r) => [r.ability, r.total]));

describe("rasgos de clase que cambian valores derivados", () => {
  describe("Explorador: Vagabundeo (nivel 6)", () => {
    it("+10 a la velocidad a pie", () => {
      expect(character("ranger", 5).d.speed).toBe(30);
      const { d } = character("ranger", 6);
      expect(d.speed).toBe(40);
      expect(d.breakdowns.speed.parts).toContainEqual({ label: "Vagabundeo", value: 10 });
    });
    it("no con armadura pesada", () => {
      const { s, entries } = character("ranger", 6);
      s.inventory.items = [{ id: "cota", ref: ref("item:chain mail|xphb"), name: "Cota de malla", quantity: 1, equipped: true, notes: "" }];
      expect(derive(s, entries).speed).toBe(30);
    });
  });

  describe("Monje: Superviviente disciplinado (nivel 14)", () => {
    it("competencia en todas las salvaciones", () => {
      expect(character("monk", 13).d.saves.filter((r) => r.proficient)).toHaveLength(2);
      const { d } = character("monk", 14);
      expect(d.saves.every((r) => r.proficient)).toBe(true);
      // CAR 8 (−1) + competencia +5
      expect(saves(d).cha).toBe(4);
      expect(d.breakdowns.saves.cha.total).toBe(4);
    });
  });

  describe("Paladín: Aura de protección (nivel 6)", () => {
    it("suma el modificador de Carisma (mínimo +1) a todas sus salvaciones", () => {
      const before = saves(character("paladin", 5).d);
      const { d } = character("paladin", 6);
      // CAR 8 (−1): mínimo +1; mismo bonificador de competencia en los niveles 5 y 6
      for (const [a, v] of Object.entries(before)) expect(saves(d)[a]).toBe(v + 1);
      expect(d.breakdowns.saves.str.parts).toContainEqual({ label: "Aura de protección", value: 1 });
    });
    it("con Carisma alto suma su modificador", () => {
      const edit = (s: Dnd2024Sheet) => { s.baseAbilities.cha = 16; };
      const before = saves(character("paladin", 5, { edit }).d);
      const after = saves(character("paladin", 6, { edit }).d);
      for (const [a, v] of Object.entries(before)) expect(after[a]).toBe(v + 3);
    });
  });

  describe("Hechicero: Resistencia dracónica (Hechicería dracónica, nivel 3)", () => {
    it("+1 PG máximos por nivel de Hechicero", () => {
      const plain = character("sorcerer", 5).d.hp.max;
      expect(character("sorcerer", 5, { subclass: "draconic sorcery" }).d.hp.max).toBe(plain + 5);
      const at20 = character("sorcerer", 20).d.hp.max;
      expect(character("sorcerer", 20, { subclass: "draconic sorcery" }).d.hp.max).toBe(at20 + 20);
    });
    it("otra subclase no la tiene", () => {
      expect(character("sorcerer", 5, { subclass: "wild magic sorcery" }).d.hp.max).toBe(character("sorcerer", 5).d.hp.max);
    });
  });

  describe("Paladín, Juramento de gloria: Aura de presteza (nivel 7)", () => {
    it("+10 a la velocidad a pie", () => {
      expect(character("paladin", 6, { subclass: "oath of glory" }).d.speed).toBe(30);
      const { d } = character("paladin", 7, { subclass: "oath of glory" });
      expect(d.speed).toBe(40);
      expect(d.breakdowns.speed.parts).toContainEqual({ label: "Aura de presteza", value: 10 });
      expect(character("paladin", 7, { subclass: "oath of devotion" }).d.speed).toBe(30);
    });
  });

  describe("dones épicos elegidos en la elección de dote del nivel 19", () => {
    const boon = (key: string, name: string): Choice => ({
      type: "feat", source: "classFeature:epic boon|paladin|xphb|19", value: [{ ref: ref(key), name, ability: "con" }],
    });
    it("Don de velocidad: +30 a la velocidad", () => {
      const without = character("paladin", 19).d.speed;
      const { d } = character("paladin", 19, { extra: { 19: [boon("feat:boon of speed|xphb", "Boon of Speed")] } });
      expect(d.speed).toBe(without + 30);
    });
    it("Don de fortaleza: +40 PG máximos", () => {
      const s = character("paladin", 19, { extra: { 19: [boon("feat:boon of speed|xphb", "Boon of Speed")] } }).d;
      const { d } = character("paladin", 19, { extra: { 19: [boon("feat:boon of fortitude|xphb", "Boon of Fortitude")] } });
      // Ambos suben CON en 1 (mismos PG por CON): la diferencia es solo la del don
      expect(d.hp.max).toBe(s.hp.max + 40);
    });
  });
});
