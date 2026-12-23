import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { animateInEnglish, type AnimationWorkflow } from "@/foundry-module/src/automate/animations";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import type { Rec } from "@/foundry-module/src/types";

// Como los documentos de FoundryVTT: campos privados y un nombre que puede ser fijo
class Doc {
  #secret = "ok";
  declare name: string;
  flags: Rec;
  constructor(readonly documentName: string, name: string, data: Rec = {}) {
    this.flags = {};
    Object.assign(this, data);
    Object.defineProperty(this, "name", { value: name, enumerable: true });
  }
  get uuid() { return `${this.documentName}.${this.name}`; }
  secret() { return this.#secret; }
}
const imported = (name: string, english: string | null, flags: Rec = {}) =>
  new Doc("Item", name, { flags: { ...flags, [MODULE_ID]: { instanceId: name, ...(english ? { source5e: { name: english, source: "XPHB", kind: "item" } } : {}) } } });
const effect = (name: string, statuses: string[], data: Rec) => new Doc("ActiveEffect", name, { statuses: new Set(statuses), ...data });

const sword = imported("Espada larga", "Longsword");
const shield = imported("Escudo", "Shield");
const automated = imported("Bola de fuego", "Fireball", { cat: { automation: { source: "chris-premades" } } });

const docs = new Map<string, unknown>();
const setting = (value: unknown) => vi.stubGlobal("game", { settings: { get: () => value } });
type Started = Omit<AnimationWorkflow, "item"> & { item: Doc };
const start = (data: Rec, found: unknown): Started => {
  animateInEnglish(data as AnimationWorkflow, found);
  return data as Started;
};

beforeEach(() => {
  setting("cat");
  docs.clear();
  vi.stubGlobal("fromUuidSync", (uuid: string) => docs.get(uuid) ?? null);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("animaciones de los objetos", () => {
  it("un objeto oficial en español se busca por su nombre en inglés", () => {
    const data = start({ item: sword }, false);
    expect([data.item.name, data.recheckAnimation]).toEqual(["Longsword", true]);
    expect(sword.name).toBe("Espada larga");
  });
  it("el sustituto conserva lo demás del documento, también sus métodos y su clase", () => {
    const { item } = start({ item: sword }, false);
    expect([item.uuid, item.flags, item.secret()]).toEqual([sword.uuid, sword.flags, "ok"]);
    expect(item).toBeInstanceOf(Doc);
    expect("flags" in item).toBe(true);
  });
  it("una animación parecida no impide buscar la buena", () => {
    expect(start({ item: imported("Rayo de escarcha", "Ray of Frost") }, { label: "Ray" }).item.name).toBe("Ray of Frost");
  });
  it.each([
    ["con una animación puesta a mano", sword, { isCustomized: true, label: "X" }],
    ["cuyo nombre visible está en la tabla", imported("Mi arma", "Longsword"), { label: "mi  arma" }],
    ["con la entrada que añadió alguien a la tabla", imported("Espada larga +1", "+1 Longsword"), { label: "Espada larga" }],
    ["al que el jugador ha cambiado el nombre", imported("Frost Dagger", "Longsword"), { label: "Dagger" }],
    ["de un libro propio", imported("Espada larga", null), false],
    ["que no es de Roll2Go", new Doc("Item", "Espada larga"), false],
    ["que ya está en inglés", imported("Longsword", "Longsword"), false],
  ])("no toca un objeto %s", (_, item, found) => {
    const data = start({ item }, found);
    expect(data.item).toBe(item);
    expect(data.recheckAnimation).toBeUndefined();
  });
  it("si CAT cede ante A-A, no se toca lo automatizado: se lanzarían las dos", () => {
    setting("module");
    expect(start({ item: automated }, false).item).toBe(automated);
    expect(start({ item: sword }, false).item.name).toBe("Longsword");
    setting("cat");
    expect(start({ item: automated }, false).item.name).toBe("Fireball");
  });
  it("sin el ajuste de CAT se anima igual", () => {
    vi.stubGlobal("game", { settings: { get: () => { throw new Error("no registrado"); } } });
    expect(start({ item: automated }, false).item.name).toBe("Fireball");
  });
  it("un aviso sin objeto, o con uno inventado que solo tiene nombre, no hace nada", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(start({}, false)).toEqual({});
    expect(start({ item: { name: "Fuego" } }, false)).toEqual({ item: { name: "Fuego" } });
    expect(start({ activeEffect: true, item: { name: "Fuego" } }, false)).toEqual({ activeEffect: true, item: { name: "Fuego" } });
    expect(log).not.toHaveBeenCalled();
  });
});

describe("animaciones de los efectos", () => {
  it.each([
    ["la concentración", "Concentrándose: Detectar magia", ["concentrating"], imported("Detectar magia", "Detect Magic"), "Concentrating: Detect Magic"],
    ["el que se llama como su objeto", "Escudo", [], shield, "Shield"],
    ["el que lo lleva dentro", "Enredar: Apresado", [], imported("Enredar", "Entangle"), "Entangle: Apresado"],
  ])("%s", (_, name, statuses, from, expected) => {
    docs.set("origen", from);
    expect(start({ activeEffect: true, item: effect(name, statuses, { origin: "origen" }) }, false).item.name).toBe(expected);
  });
  it("el objeto puede ser el que lo lleva, o estar detrás de una actividad o de otro efecto", () => {
    docs.set("objeto", shield);
    docs.set("actividad", { documentName: "Activity", item: shield });
    docs.set("efecto", { documentName: "ActiveEffect", parent: shield });
    const from: Rec[] = [
      { parent: shield }, { origin: "objeto" }, { origin: "actividad" }, { origin: "efecto" },
      { origin: "no existe", flags: { dnd5e: { item: { uuid: "objeto" } } } }, { parent: new Doc("Actor", "Escudo"), origin: "objeto" },
    ];
    for (const data of from) expect(start({ activeEffect: true, item: effect("Escudo", [], data) }, false).item.name).toBe("Shield");
  });
  it("uno en inglés, sin origen o con uno que no existe se queda igual", () => {
    docs.set("objeto", shield);
    for (const item of [effect("Shielded", [], { origin: "objeto" }), effect("Escudo", [], {}), effect("Escudo", [], { origin: "nada" })]) {
      const data = start({ activeEffect: true, item }, false);
      expect(data.item).toBe(item);
      expect(data.recheckAnimation).toBeUndefined();
    }
  });
  it("los de algo automatizado no se tocan si CAT anima o cede: se lanzarían las dos", () => {
    const from = imported("Escudo", "Shield", { cat: { automation: { source: "chris-premades" } } });
    const name = (priority: string) => {
      setting(priority);
      return start({ activeEffect: true, item: effect("Escudo", [], { parent: from }) }, false).item.name;
    };
    expect(["cat", "module", "both", "off"].map(name)).toEqual(["Escudo", "Escudo", "Shield", "Shield"]);
  });
  it("un fallo al buscar el origen se apunta y no rompe la animación", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fromUuidSync", () => { throw new Error("compendio"); });
    const item = effect("Escudo", [], { origin: "objeto" });
    expect(start({ activeEffect: true, item }, false)).toEqual({ activeEffect: true, item });
    expect(log).toHaveBeenCalledOnce();
  });
});
