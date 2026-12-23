import { describe, expect, it } from "vitest";
import { convertBrew } from "@/lib/rules/import/brew";
import { baseKey, neededBases, rawFilesFrom } from "@/lib/rules/import/bases";
import { checkBrewShape, checkCopyBudget } from "@/lib/rules/import/limits";
import type { Homebrew } from "@/lib/rules/import/homebrew";
import { SKILL_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import type { ClassData } from "@/lib/rules/types";

const S = "CASA";
const feature = (name: string, level: number, over: object = {}) => ({ name, source: S, className: "Vigía", classSource: S, level, entries: [`Texto de ${name}.`], ...over });
const monster = (name: string, source: string, over: object = {}) => ({
  name, source, size: ["S"], type: "humanoid", alignment: ["N", "E"], ac: [15], hp: { average: 7, formula: "2d6" }, speed: { walk: 30 },
  str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8, passive: 9, languages: ["Common"], cr: "1/4",
  action: [{ name: "Slash", entries: ["A slash."] }], ...over,
});
const brew = (): Homebrew => ({
  _meta: { sources: [{ json: S, full: "Libro de la casa", authors: ["Ana"], url: "https://example.com" }] },
  class: [{
    name: "Vigía", source: S, hd: { number: 1, faces: 8 }, proficiency: ["str", "wis"],
    startingProficiencies: { skills: [{ any: 2 }] }, classFeatures: ["Ojo atento|Vigía|CASA|1", "Paso firme|Vigía|CASA|2"],
    classSpells: ["Light", "Acid Burn|CASA"],
  }],
  classFeature: [feature("Ojo atento", 1), feature("Paso firme", 2)],
  subclass: [
    { name: "Escudo Vivo", shortName: "Escudo", source: S, className: "Fighter", classSource: "PHB", subclassFeatures: ["Muro|Fighter|PHB|Escudo|CASA|3"] },
    { name: "Vigía Gris", shortName: "Gris", source: S, className: "Vigía", classSource: S, subclassFeatures: [] },
  ],
  subclassFeature: [{ name: "Muro", source: S, className: "Fighter", classSource: "PHB", subclassShortName: "Escudo", subclassSource: S, level: 3, entries: ["Bloqueas."] }],
  race: [{ name: "Musgo", source: S, size: ["M"], speed: 30, entries: [], _versions: [{ name: "Musgo; Alto", source: S }] }],
  feat: [{ name: "Ojo", source: S, category: "G", entries: ["Ves mucho."] }],
  monster: [monster("Goblin rojo", S, { _copy: { name: "Goblin", source: "MM" } })],
  adventure: [{ name: "La cueva", source: S }],
} as Homebrew);
const goblin = rawFilesFrom([{ prop: "monster", data: monster("Goblin", "MM") }]);
const unit = (out: ReturnType<typeof convertBrew>, key: string) => out.units.find((u) => u.key === key);

describe("convertBrew", () => {
  const out = convertBrew(brew(), goblin);

  it("una unidad por elemento; sus rasgos y legados entran con ella", () => {
    expect(out.problems).toEqual([]);
    expect(out.units.map((u) => u.key).sort()).toEqual([
      "class:vigía|casa", "feat:ojo|casa", "monster:goblin rojo|casa", "species:musgo|casa",
      "subclass:escudo vivo|fighter|phb|casa", "subclass:vigía gris|vigía|casa",
    ]);
    expect(unit(out, "class:vigía|casa")!.children).toEqual(["classFeature:ojo atento|vigía|casa|1", "classFeature:paso firme|vigía|casa|2"]);
    expect(unit(out, "species:musgo|casa")!.children).toEqual(["lineage:alto|casa"]);
    expect(unit(out, "subclass:escudo vivo|fighter|phb|casa")!.children).toHaveLength(1);
    expect(out.entries.get("lineage:alto|casa")).toMatchObject({ kind: "lineage", source: S });
  });

  it("una subclase necesita su clase, esté en el archivo o no", () => {
    expect(unit(out, "subclass:escudo vivo|fighter|phb|casa")).toMatchObject({ requires: "class:fighter|phb", detail: "Fighter" });
    expect(unit(out, "subclass:vigía gris|vigía|casa")!.requires).toBe("class:vigía|casa");
    expect(unit(out, "class:vigía|casa")!.requires).toBeNull();
  });

  it("fuente, autores y edición; lo que no se trata se cuenta", () => {
    expect(out.sources).toEqual([{ id: S, name: "Libro de la casa", authors: ["Ana"], url: "https://example.com" }]);
    expect(out.ignored).toEqual([{ label: "Aventuras", count: 1 }]);
    expect(convertBrew({ ...brew(), rareza: [{ name: "x", source: S }] } as Homebrew, goblin).ignored).toContainEqual({ label: "Otros", count: 1 });
    const edition = (e?: string) => convertBrew({ ...brew(), _meta: { ...brew()._meta, edition: e } }, goblin).edition;
    expect([edition("one"), edition("classic"), edition()]).toEqual(["2024", "2014", null]);
  });

  it("la clase lleva su lista de conjuros y, si elige cualquier habilidad, las 18", () => {
    const data = out.entries.get("class:vigía|casa")!.data as ClassData;
    expect(data.extraSpells!.map((r) => r.key)).toEqual(["spell:light|phb", "spell:light|xphb", "spell:acid burn|casa"]);
    expect(data.skills.from.toSorted()).toEqual(Object.keys(SKILL_NAMES).toSorted());
  });

  it("un rasgo suelto de una clase que no está en el archivo no se importa", () => {
    const b = brew();
    b.classFeature!.push(feature("Extra", 5, { className: "Fighter", classSource: "PHB" }));
    const r = convertBrew(b, goblin);
    expect(r.problems).toEqual([{ name: "Extra", kind: "classFeature", reason: "Añade un rasgo a una clase que ya existe, y eso no se puede importar." }]);
    expect([...r.entries.keys()].some((k) => k.includes("extra"))).toBe(false);
  });

  it("una copia sin su original se explica; con él, se convierte", () => {
    expect(convertBrew(brew(), {}).problems).toEqual([{ name: "Goblin rojo", kind: "monster", reason: "Es una copia de Goblin (MM), que no está en Roll2Go." }]);
    expect(out.entries.has("monster:goblin rojo|casa")).toBe(true);
    // El original no entra, aunque sea de la misma fuente
    const same = convertBrew({ ...brew(), monster: [monster("Rojo", S, { _copy: { name: "Goblin", source: S } })] } as Homebrew, rawFilesFrom([{ prop: "monster", data: monster("Goblin", S) }]));
    expect(same.units.filter((u) => u.kind === "monster").map((u) => u.name)).toEqual(["Rojo"]);
  });

  it("avisa de los cambios de una copia que no se aplican", () => {
    const note = "Copia con cambios que Roll2Go no aplica: revisa su texto.";
    const notes = (copy: object) => unit(convertBrew({ ...brew(), monster: [monster("Rojo", S, { _copy: { name: "Goblin", source: "MM", ...copy } })] } as Homebrew, goblin), "monster:rojo|casa")!.notes;
    expect(notes({ _mod: { "*": { mode: "replaceTxt", replace: "a", with: "b" } } })).toEqual([note]);
    expect(notes({ _templates: [{ name: "Zombie", source: "MM" }] })).toEqual([note]);
    expect(notes({ _mod: { action: { mode: "appendArr", items: { name: "Bite", entries: ["x"] } } } })).toEqual([]);
  });

  it("varias fuentes en un archivo, declaradas o no", () => {
    const b = brew();
    b.feat!.push({ name: "Otra", source: "EXTRA", category: "G", entries: ["x"] });
    const r = convertBrew(b, goblin);
    expect(r.sources.map((s) => [s.id, s.name])).toEqual([[S, "Libro de la casa"], ["EXTRA", "EXTRA"]]);
    expect(unit(r, "feat:otra|extra")!.source).toBe("EXTRA");
  });

  it("los rasgos de una subclase de otra fuente del archivo cuelgan de ella", () => {
    const b = brew();
    b.subclassFeature!.push({ name: "Más", source: "EXTRA", className: "Fighter", classSource: "PHB", subclassShortName: "Escudo", subclassSource: S, level: 6, entries: ["x"] });
    expect(unit(convertBrew(b, goblin), "subclass:escudo vivo|fighter|phb|casa")!.children).toHaveLength(2);
  });

  it("una subespecie de una especie oficial es una unidad que la necesita", () => {
    const b: Homebrew = { subrace: [{ name: "Umbrío", source: S, raceName: "Elf", raceSource: "PHB", entries: ["x"] }] };
    const r = convertBrew(b, rawFilesFrom([{ prop: "race", data: { name: "Elf", source: "PHB", size: ["M"], speed: 30, entries: [] } }]));
    expect(r.units).toMatchObject([{ kind: "lineage", requires: "species:elf|phb", detail: "Elf" }]);
  });

  it("lo que no cabe se dice, sin recortarlo", () => {
    const r = convertBrew({ feat: [{ name: "Largo", source: S, category: "G", entries: Array(4).fill("a".repeat(15_000)) }, { name: "n".repeat(121), source: S, category: "G", entries: ["x"] }] }, {});
    expect(r.units).toEqual([]);
    expect(r.problems.map((p) => p.reason)).toEqual(["Su texto es demasiado largo.", "Su nombre es demasiado largo."]);
  });

  it("lo reimpreso en un libro nuevo se ofrece: lo ha elegido quien importa", () => {
    const r = convertBrew({ feat: [{ name: "Viejo", source: S, category: "G", entries: ["x"], reprintedAs: ["Viejo|XPHB"] }] }, {});
    expect(r.entries.get("feat:viejo|casa")!.superseded).toBeUndefined();
  });

  it("un archivo sin nada importable no falla", () => {
    expect(convertBrew({}, {})).toMatchObject({ units: [], problems: [], ignored: [], sources: [] });
  });
});

describe("bases", () => {
  it("pide las bases de las copias que no están en el archivo, sin repetir, y la especie de una subespecie", () => {
    const b = brew();
    b.monster!.push(monster("Otro", S, { _copy: { name: "GOBLIN", source: "mm" } }), monster("Hijo", S, { _copy: { name: "Otro", source: S } }));
    b.subrace = [{ name: "Umbrío", source: S, raceName: "Elf", raceSource: "PHB" }];
    expect(neededBases(b).toSorted((x, y) => x.prop.localeCompare(y.prop))).toEqual([{ prop: "monster", lookup: "goblin|mm" }, { prop: "race", lookup: "elf|phb" }]);
  });

  it("la clave distingue rasgos con el mismo nombre", () => {
    const f = (className: string, level: number) => baseKey("classFeature", { name: "Spellcasting", source: "PHB", className, classSource: "PHB", level });
    expect(new Set([f("Bard", 1), f("Cleric", 1), f("Bard", 2)]).size).toBe(3);
  });
});

describe("límites", () => {
  it("un archivo desmedido se rechaza sin desbordar", () => {
    let deep: unknown = "x";
    for (let i = 0; i < 100_000; i++) deep = [deep];
    expect(checkBrewShape({ feat: [{ entries: deep }] })).toMatch(/anidado/);
    expect(checkBrewShape({ feat: Array(6001).fill({}) })).toMatch(/6000/);
    expect(checkBrewShape([])).toMatch(/5etools/);
    expect(checkBrewShape({ feat: [{ entries: ["a".repeat(20_001)] }] })).toMatch(/texto/);
    expect(checkBrewShape({ feat: [{ entries: [`{@a${" ".repeat(200)}`] }] })).toMatch(/texto/);
    expect(checkBrewShape(brew())).toBeNull();
  });

  it("miles de copias de algo grande se rechazan antes de copiar", () => {
    const big = monster("Goblin", "MM", { trait: [{ name: "x", entries: Array(10).fill("a".repeat(10_000)) }] });
    const copies = (n: number): Homebrew => ({ monster: Array.from({ length: n }, (_, i) => monster(`C${i}`, S, { _copy: { name: "Goblin", source: "MM" } })) });
    const bases = rawFilesFrom([{ prop: "monster", data: big }]);
    expect(checkCopyBudget(copies(1000), bases)).toMatch(/demasiado complejo/);
    expect(checkCopyBudget(copies(5), bases)).toBeNull();
  });

  it("también las versiones y las variables repetidas", () => {
    const versions = { feat: [{ name: "x", source: S, entries: ["a".repeat(19_000)], _versions: Array.from({ length: 5000 }, (_, i) => ({ name: `v${i}` })) }] };
    expect(checkCopyBudget(versions, {})).toMatch(/demasiado complejo/);
    const vars = { feat: [{ name: "x", source: S, entries: [], _versions: [{ _abstract: { name: "{{a}}", entries: ["{{a}}".repeat(3500)] }, _implementations: [{ _variables: { a: "b".repeat(19_000) } }] }] }] };
    expect(checkCopyBudget(vars, {})).toMatch(/demasiado complejo/);
  });

  it("una cadena de copias que se copian a sí mismas termina", () => {
    const loop: Homebrew = { monster: [monster("A", S, { _copy: { name: "B", source: S } }), monster("B", S, { _copy: { name: "A", source: S } })] };
    expect(checkCopyBudget(loop, {})).toBeNull();
    expect(() => convertBrew(loop, {})).not.toThrow();
  });
});

describe("archivos hechos para bloquear el servidor", () => {
  const timed = (file: Homebrew) => {
    const start = performance.now();
    convertBrew(file, {});
    return performance.now() - start;
  };
  const feat = (name: string, text: string) => ({ name, source: "CASA", entries: Array(20).fill(text) });

  it("miles de etiquetas en un texto se convierten en un momento", () => {
    for (const tag of ["{@b x}", "{@spell a|b}", "{@b x"]) {
      const text = tag.repeat(Math.floor(19_000 / tag.length));
      expect(timed({ feat: Array.from({ length: 15 }, (_, i) => feat(`F${i}`, text)) } as never), tag).toBeLessThan(2500);
    }
  });

  it("no se admiten copias que generen decenas de megas ni etiquetas muy anidadas", () => {
    const base = feat("A", "{@b x}".repeat(3000));
    const copies = Array.from({ length: 60 }, (_, i) => ({ name: `C${i}`, source: "CASA", _copy: { name: "A", source: "CASA" } }));
    expect(checkCopyBudget({ feat: [base, ...copies] } as never, {})).toMatch(/demasiado complejo/);
    expect(checkBrewShape({ feat: [feat("A", "{@b ".repeat(30) + "x" + "}".repeat(30))] })).toMatch(/demasiado complejo/);
    expect(checkBrewShape({ feat: [feat("A", "{@b {@i x} y} ".repeat(50))] })).toBeNull();
  });
});
