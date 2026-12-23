import { describe, expect, it } from "vitest";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { derive } from "@/lib/rules/dnd2024/derive";
import { featureUses, scaleValue, usesVars } from "@/lib/rules/dnd2024/derive/featureUses";
import type { Dnd2024Sheet, Dnd2024SheetV2, LevelEntry } from "@/lib/rules/dnd2024/sheet/sheet";
import { upgradeSheet } from "@/lib/rules/dnd2024/sheet/upgrade";
import type { ClassData } from "@/lib/rules/types";
import { B, buildCatalog, ref } from "../fixtureCatalog";

const v1 = (): Dnd2024Sheet => ({
  version: 1,
  species: { ref: ref("species:elf|xphb"), name: "Elfo" },
  lineage: { ref: ref("lineage:drow|xphb"), name: "Drow" },
  background: { ref: ref("background:acolyte|xphb"), name: "Acólito", abilities: { wis: 2, int: 1 }, equipment: "A" },
  classes: [{ ref: ref("class:barbarian|xphb"), name: "Bárbaro", level: 1, subclass: null, skills: ["athletics", "intimidation"], equipment: "A" }],
  abilityMethod: "standard",
  baseAbilities: { str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 },
  rolls: null,
  speciesChoices: { skills: ["perception"], size: null },
  alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
  hp: { max: null, current: null, temp: 0 },
});

const entries = buildCatalog(["class-barbarian.json", "class-fighter.json", "class-bard.json", "class-wizard.json", "class-monk.json", "class-sorcerer.json"]);
const RAGE = `${B}:classFeature:rage|barbarian|xphb|1`;

// Hoja con los niveles dados: `[clase, niveles]` en orden
const sheetOf = (classes: [string, number][], extra: Partial<Dnd2024SheetV2> = {}): Dnd2024SheetV2 => {
  let i = 0;
  const s = upgradeSheet(v1(), entries, () => `id${++i}`);
  s.levels = [];
  const perClass = new Map<string, number>();
  for (const [name, count] of classes) {
    for (let k = 0; k < count; k++) {
      const classLevel = (perClass.get(name) ?? 0) + 1;
      perClass.set(name, classLevel);
      s.levels.push({
        n: s.levels.length + 1, class: { ref: ref(`class:${name}|xphb`), name }, classLevel,
        hp: { method: "average", value: 5 }, choices: [],
      } satisfies LevelEntry);
    }
  }
  return Object.assign(s, extra);
};
const usesOf = (s: Dnd2024SheetV2, cat = entries) => derive(s, cat).featureUses;
const find = (list: ReturnType<typeof usesOf>, key: string) => list.find((u) => u.key === key);

describe("featureUses", () => {
  it("Bárbaro 1: Furia 2 usos, descanso largo y 1 con el corto", () => {
    expect(find(usesOf(sheetOf([["barbarian", 1]])), RAGE)).toEqual({
      key: RAGE, name: expect.any(String), max: 2, used: 0, recovery: { long: "all", short: 1 },
    });
  });
  it("usados de la hoja, recortados al máximo", () => {
    expect(find(usesOf(sheetOf([["barbarian", 1]], { featureUses: { [RAGE]: 5 } })), RAGE)?.used).toBe(2);
    expect(find(usesOf(sheetOf([["barbarian", 1]], { featureUses: { [RAGE]: 1 } })), RAGE)?.used).toBe(1);
  });
  it("hoja antigua sin featureUses: todo disponible", () => {
    expect(usesOf(sheetOf([["barbarian", 1]])).every((u) => u.used === 0)).toBe(true);
  });
  it("multiclase Bárbaro 3 / Guerrero 1: la escala de Furia usa el nivel de Bárbaro", () => {
    const list = usesOf(sheetOf([["barbarian", 3], ["fighter", 1]]));
    expect(find(list, RAGE)?.max).toBe(3);
    expect(find(list, `${B}:classFeature:second wind|fighter|xphb|1`)).toMatchObject({ max: 2, recovery: { long: "all", short: 1 } });
  });
  it("Guerrero: Oleada de acción recupera todo con el corto e Indomitable crece por niveles", () => {
    const list = usesOf(sheetOf([["fighter", 9]]));
    expect(find(list, `${B}:classFeature:action surge|fighter|xphb|2`)).toMatchObject({ max: 1, recovery: { long: "all", short: "all" } });
    expect(find(list, `${B}:classFeature:indomitable|fighter|xphb|9`)).toMatchObject({ max: 1, recovery: { long: "all", short: "none" } });
    const l17 = usesOf(sheetOf([["fighter", 17]]));
    expect(find(l17, `${B}:classFeature:indomitable|fighter|xphb|9`)?.max).toBe(3);
    expect(find(l17, `${B}:classFeature:action surge|fighter|xphb|2`)?.max).toBe(2);
    // Una sola entrada por rasgo aunque el catálogo lo repita en los niveles 13 y 17
    expect(l17.filter((u) => u.key.includes("indomitable"))).toHaveLength(1);
  });
  it("Mago 1: Recuperación arcana 1 uso, solo descanso largo", () => {
    expect(find(usesOf(sheetOf([["wizard", 1]])), `${B}:classFeature:arcane recovery|wizard|xphb|1`))
      .toMatchObject({ max: 1, recovery: { long: "all", short: "none" } });
  });
  it("Monje 2: puntos de concentración de la tabla, vuelven con el corto; Hechicero 2: puntos de hechicería", () => {
    expect(find(usesOf(sheetOf([["monk", 2]])), `${B}:classFeature:monk's focus|monk|xphb|2`))
      .toMatchObject({ name: "Puntos de concentración", max: 2, recovery: { long: "all", short: "all" } });
    expect(find(usesOf(sheetOf([["sorcerer", 2]])), `${B}:classFeature:font of magic|sorcerer|xphb|2`))
      .toMatchObject({ name: "Puntos de hechicería", max: 2, recovery: { long: "all", short: "none" } });
  });

  it("Bardo: Inspiración bárdica sin corto hasta el nivel 5", () => {
    const key = `${B}:classFeature:bardic inspiration|bard|xphb|1`;
    expect(find(usesOf(sheetOf([["bard", 1]])), key)).toMatchObject({ max: 1, recovery: { long: "all", short: "none" } });
    expect(find(usesOf(sheetOf([["bard", 5]])), key)).toMatchObject({ recovery: { long: "all", short: "all" } });
  });

  describe("datos de Foundry", () => {
    const WM = "classFeature:weapon mastery|barbarian|xphb|1";
    const withFoundry = (foundry: unknown) => {
      const cat = new Map(entries);
      cat.set(`${B}:${WM}`, { ...(entries.get(RAGE) as CatalogEntry), ref: ref(WM), name: "Weapon Mastery", foundry });
      return find(usesOf(sheetOf([["barbarian", 1]]), cat), `${B}:${WM}`);
    };
    it("sr recoverAll: el corto lo devuelve todo", () => {
      expect(withFoundry({ system: { "uses.max": "@prof", "uses.recovery": [{ period: "sr", type: "recoverAll" }] } }))
        .toMatchObject({ max: 2, recovery: { long: "all", short: "all" } });
    });
    it("sr formula: el corto devuelve el número evaluado", () => {
      const recovery = [{ period: "lr", type: "recoverAll" }, { period: "sr", type: "formula", formula: "1" }];
      expect(withFoundry({ system: { "uses.max": "3", "uses.recovery": recovery } }))
        .toMatchObject({ max: 3, recovery: { long: "all", short: 1 } });
    });
    it("los usos que se pierden al descansar cuentan lo ya hecho, no lo que queda: sin contador (Overchannel)", () => {
      expect(withFoundry({ system: { "uses.max": "20", "uses.spent": 20, "uses.recovery": [{ period: "lr", type: "loseAll" }] } })).toBeUndefined();
    });
    it("los que se pierden al descansar pero empiezan llenos siguen siendo un contador (Arcane Ward)", () => {
      expect(withFoundry({ system: { "uses.max": "5", "uses.recovery": [{ period: "lr", type: "loseAll" }] } })).toMatchObject({ max: 5 });
    });
    it("sin recuperación solo el largo; máximo numérico; fórmula desconocida o menor que 1: sin contador", () => {
      expect(withFoundry({ system: { "uses.max": 2 } })).toMatchObject({ max: 2, recovery: { long: "all", short: "none" } });
      expect(withFoundry({ system: { "uses.max": "@scale.psi-warrior.die.number" } })).toBeUndefined();
      expect(withFoundry({ system: { "uses.max": "0" } })).toBeUndefined();
      expect(withFoundry({ system: {} })).toBeUndefined();
      expect(withFoundry(null)).toBeUndefined();
    });
  });

  describe("contadores de especie", () => {
    const speciesUses = (speciesKey: string, level: number, prof = 2, extra: Partial<Dnd2024SheetV2> = {}) => {
      const vars = usesVars({ prof, mods: { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 } }, []);
      const groups = [{ title: "Especie", source: "species" as const, ref: ref(speciesKey), features: [] }];
      return featureUses(sheetOf([["barbarian", level]], extra), entries, groups, vars);
    };
    const names = (list: ReturnType<typeof speciesUses>) => list.map((u) => u.name);
    const ORC = `${B}:species:orc|xphb`;

    it("Orco con competencia +2: Oleada de adrenalina y Aguante incansable", () => {
      expect(speciesUses("species:orc|xphb", 1)).toEqual([
        {
          key: `${ORC}#adrenaline-rush`, name: "Oleada de adrenalina", max: 2, used: 0, recovery: { long: "all", short: "all" },
          owner: ORC, activation: "bonus",
        },
        { key: ORC, name: "Aguante incansable", max: 1, used: 0, recovery: { long: "all", short: "none" }, owner: ORC },
      ]);
    });
    it("Goliat: Forma grande desde el nivel 5", () => {
      expect(names(speciesUses("species:goliath|xphb", 4))).toEqual(["Ancestro gigante"]);
      expect(names(speciesUses("species:goliath|xphb", 5))).toEqual(["Ancestro gigante", "Forma grande"]);
    });
    it("Dracónido: Vuelo dracónico desde el 5; Aasimar: Revelación celestial desde el 3", () => {
      expect(names(speciesUses("species:dragonborn|xphb", 4))).toEqual(["Arma de aliento"]);
      expect(names(speciesUses("species:dragonborn|xphb", 5))).toEqual(["Arma de aliento", "Vuelo dracónico"]);
      expect(names(speciesUses("species:aasimar|xphb", 2))).toEqual(["Manos sanadoras"]);
      expect(names(speciesUses("species:aasimar|xphb", 3))).toEqual(["Manos sanadoras", "Revelación celestial"]);
    });
    it("Enano con competencia +3: Sentido de la piedra, 3 usos", () => {
      expect(speciesUses("species:dwarf|xphb", 9, 3)).toMatchObject([{ name: "Sentido de la piedra", max: 3, activation: "bonus" }]);
    });
    it("usados: la clave de la especie es Aguante incansable; las demás llevan #id y se recortan al máximo", () => {
      const orc = speciesUses("species:orc|xphb", 1, 2, { featureUses: { [ORC]: 1 } });
      expect(orc.find((u) => u.name === "Aguante incansable")?.used).toBe(1);
      expect(orc.find((u) => u.name === "Oleada de adrenalina")?.used).toBe(0);
      const goliath = speciesUses("species:goliath|xphb", 5, 2, { featureUses: { [`${B}:species:goliath|xphb#large-form`]: 3 } });
      expect(goliath.find((u) => u.name === "Forma grande")?.used).toBe(1);
    });
  });
});

describe("scaleValue", () => {
  const data = (id: string, v: string) => ({ table: { columns: [{ id, label: id, values: [v] }] } }) as unknown as ClassData;
  it("solo celdas numéricas, y los alias de Foundry", () => {
    expect(scaleValue(data("rage-damage", "+2"), "barbarian", "rage-damage", 1)).toBe(2);
    expect(scaleValue(data("rages", "—"), "barbarian", "rages", 1)).toBeNull();
    expect(scaleValue(data("bardic-die", "1d6"), "bard", "inspiration", 1)).toBeNull();
    expect(scaleValue(data("focus-points", "4"), "monk", "focus", 1)).toBe(4);
    expect(scaleValue(data("wild-shape", "2"), "druid", "wild-shape-uses", 1)).toBe(2);
    expect(scaleValue(data("martial-arts", "6"), "monk", "die", 1)).toBe(6);
  });
  it("catálogo sin id de columnas: null", () => {
    expect(scaleValue({ table: { columns: [{ label: "Furias", values: ["2"] }] } } as unknown as ClassData, "barbarian", "rages", 1)).toBeNull();
    expect(scaleValue(undefined, "barbarian", "rages", 1)).toBeNull();
  });
});
