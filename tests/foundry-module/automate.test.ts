import { describe, expect, it } from "vitest";
import { candidates, cleanFlags, giveBack, liveSource, ownersOf, pickAutomation, withAutomation, type Automation } from "@/foundry-module/src/automate/plan";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import type { ReportLine } from "@/foundry-module/src/plan";
import { snapshotOf } from "@/foundry-module/src/snapshot";
import type { Rec } from "@/foundry-module/src/types";

const OFFICIAL = { name: "Second Wind", source: "XPHB", kind: "classFeature" };
const item = (id: string, mark: Rec = {}, extra: Rec = {}) => ({
  id, type: "feat", name: id, system: {}, effects: [], flags: { [MODULE_ID]: { instanceId: id, source5e: OFFICIAL, ...mark }, ...(extra.flags as Rec) }, ...(extra.type ? { type: extra.type as string } : {}),
});
const picked = (...items: ReturnType<typeof item>[]) => candidates(snapshotOf({ flags: {}, system: {}, items })).map((i) => i.id);

describe("qué se automatiza", () => {
  it("lo importado de un libro oficial que siga como llegó", () => {
    expect(picked(item("a"), item("b"))).toEqual(["a", "b"]);
  });
  it("un libro propio con un rasgo llamado como uno oficial no se automatiza", () => {
    expect(picked(item("a", { source5e: undefined }))).toEqual([]);
  });
  it("ni lo creado en FoundryVTT, lo editado a mano, las clases o lo que ya se automatizó", () => {
    expect(picked(item("a", { pushed: true }))).toEqual([]);
    expect(picked(item("a", { hash: "otra" }))).toEqual([]);
    expect(picked(item("a", {}, { type: "class" }), item("b", {}, { type: "subclass" }))).toEqual([]);
    expect(picked(item("a", { automation: { source: "cpr", version: "1", flags: [] } }))).toEqual([]);
    expect(picked(item("a", {}, { flags: { cat: { automation: { source: "cpr" } } } }))).toEqual([]);
  });
  it("de quién es un rasgo; si no se sabe, de nadie; lo que no da una clase, sin dueño", () => {
    const mark = (m: Rec) => ({ [MODULE_ID]: m });
    expect(ownersOf(mark({ owners: ["psi-warrior", "fighter"] }))).toEqual(["psi-warrior", "fighter"]);
    expect(ownersOf(mark({ source5e: OFFICIAL }))).toEqual([]);
    expect(ownersOf(mark({ source5e: { ...OFFICIAL, kind: "spell" } }))).toBeNull();
  });
});

describe("elegir la automatización", () => {
  const soulknife: Automation = { source: "cpr", config: { subclassIdentifier: "soulknife" }, scales: [{ classIdentifier: "soulknife" }] };
  const plain: Automation = { source: "gps" };
  const all = ["fighter", "psi-warrior", "rogue", "soulknife"];
  it("la de otra subclase no vale, aunque el personaje también la tenga", () => {
    expect(pickAutomation([soulknife], ["psi-warrior", "fighter"], all)).toBeNull();
    expect(pickAutomation([soulknife], ["soulknife", "rogue"], all)).toBe(soulknife);
    expect(pickAutomation([soulknife, plain], ["psi-warrior", "fighter"], all)).toBe(plain);
  });
  it("sin dueño, basta con que el personaje tenga la clase", () => {
    expect(pickAutomation([soulknife], null, all)).toBe(soulknife);
    expect(pickAutomation([soulknife], null, ["wizard"])).toBeNull();
  });
  it("el identificador puede venir como valor por defecto; lo que no se entiende no descarta", () => {
    expect(pickAutomation([{ source: "cpr", config: { classIdentifier: { default: "rogue" } } }], ["wizard"], all)).toBeNull();
    const odd: Automation = { source: "cpr", config: { classIdentifier: { default: 3 } } };
    expect(pickAutomation([odd], ["wizard"], all)).toBe(odd);
  });
});

describe("devolver lo que quita la automatización", () => {
  const before = {
    _id: "a", name: "Escudo", type: "spell", img: "mio.webp", folder: "f",
    system: {
      description: { value: "<p>Texto</p>" }, ability: "int", prepared: 0, requirements: "Wizard", prerequisites: { level: 2 }, type: { value: "race", subtype: "" },
      uses: { max: "5", spent: 5 }, activities: { x: {} }, equipped: false, attuned: true,
    },
    flags: { [MODULE_ID]: { instanceId: "i", hash: "h" }, "mi-modulo": { a: 1 }, dnd5e: { x: 1 } },
  };
  const after = {
    _id: "a", name: "Shield", type: "spell", img: "cpr.webp", folder: null,
    system: {
      description: { value: "<p>Otro</p>" }, ability: "", prepared: 1, requirements: "", prerequisites: { level: null }, type: { value: "monster", subtype: "maneuver" },
      uses: { max: "@prof", spent: 0 }, activities: { y: {} }, equipped: true, attuned: false,
    },
    flags: { cat: { automation: { source: "cpr", version: "2" } }, "midi-qol": { z: 1 }, dnd5e: { y: 2 } },
  };
  const copies = structuredClone([before, after]);
  const out = giveBack(before, after, 3) as Rec & { system: Rec; flags: Rec };

  it("vuelve lo del jugador, también los ceros y los «no»; las acciones son las nuevas", () => {
    expect(out).toMatchObject({
      name: "Escudo", img: "mio.webp", folder: "f",
      system: {
        description: { value: "<p>Texto</p>" }, ability: "int", prepared: 0, requirements: "Wizard", prerequisites: { level: 2 }, type: { value: "race", subtype: "maneuver" },
        uses: { max: "@prof", spent: 3 }, equipped: false, attuned: true,
      },
    });
    expect(out.system.activities).toEqual({ y: {} });
  });
  it("conserva las marcas de otros módulos y apunta las que trajo la automatización", () => {
    expect(out.flags).toEqual({
      [MODULE_ID]: { instanceId: "i", hash: "h", automation: { source: "cpr", version: "2", flags: ["cat", "midi-qol"] } },
      "mi-modulo": { a: 1 }, dnd5e: { x: 1, y: 2 }, cat: { automation: { source: "cpr", version: "2" } }, "midi-qol": { z: 1 },
    });
  });
  it("un icono genérico deja sitio al de la automatización, y se queda el texto que solo añade notas", () => {
    const o = giveBack({ ...before, img: "icons/svg/item-bag.svg" }, { ...after, system: { ...after.system, description: { value: "<p>Texto</p><p>Nota</p>" } } }, null) as { img: string; system: Rec };
    expect(o.img).toBe("cpr.webp");
    expect(o.system.description).toEqual({ value: "<p>Texto</p><p>Nota</p>" });
    expect(o.system.uses).toEqual({ max: "@prof", spent: 5 });
  });
  it("sin usos después, no los inventa; y no toca lo que recibe", () => {
    const o = giveBack(before, { ...after, system: { ...after.system, uses: { max: "", spent: 0 } } }, null) as { system: Rec };
    expect(o.system.uses).toEqual({ max: "", spent: 0 });
    expect([before, after]).toEqual(copies);
  });
});

describe("marcas e informe", () => {
  it("al sustituir el objeto se van las marcas de la automatización, menos lo que configuró el jugador", () => {
    const flags = { cat: { automation: { source: "cpr" }, config: { a: 1 } }, "midi-qol": {}, otro: {} };
    expect(cleanFlags(flags, { source: "cpr", version: "2", flags: ["cat", "midi-qol"] })).toEqual({ cat: { config: { a: 1 } }, otro: {} });
    expect(cleanFlags({ cat: { automation: { source: "cpr" } }, "midi-qol": {} }, null)).toEqual({ "midi-qol": {} });
  });
  it("se da por automatizado lo que lo está ahora, no lo que lo estuvo", () => {
    expect(liveSource({ cat: { automation: { source: "cpr" } } })).toBe("cpr");
    expect(liveSource({ [MODULE_ID]: { automation: { source: "cpr" } } })).toBeNull();
  });
  it("cada línea dice quién la automatiza, o que no se ha podido", () => {
    const line = (id: string): ReportLine => ({ id, section: "features", name: id, status: "manual", reasons: ["effect"], source: "roll2go" });
    expect(withAutomation([line("a"), line("b"), line("c")], new Map([["a", "cpr"]]), new Set(["b"]))).toEqual([
      { ...line("a"), status: "automated", by: "cpr", reasons: [] }, { ...line("b"), reasons: ["effect", "automationFailed"] }, line("c"),
    ]);
  });
});
