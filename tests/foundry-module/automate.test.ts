import { afterEach, describe, expect, it, vi } from "vitest";
import { running } from "@/foundry-module/src/apply";
import { automator, scaler, sourceLabel, type Automator } from "@/foundry-module/src/automate/cat";
import { candidates, cleanFlags, giveBack, liveSource, ownersOf, pickAutomation, withAutomation, type Automation } from "@/foundry-module/src/automate/plan";
import { automate, keepMark, refreshScales, rehash } from "@/foundry-module/src/automate/run";
import { isRec, MODULE_ID } from "@/foundry-module/src/convert/context";
import { fingerprint } from "@/foundry-module/src/fingerprint";
import type { ReportLine } from "@/foundry-module/src/plan";
import { snapshotOf, takeSnapshot } from "@/foundry-module/src/snapshot";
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
  const all = ["class:fighter", "subclass:psi-warrior", "class:rogue", "subclass:soulknife"];
  it("la de otra subclase no vale, aunque el personaje también la tenga", () => {
    expect(pickAutomation([soulknife], ["psi-warrior", "fighter"], all)).toBeNull();
    expect(pickAutomation([soulknife], ["soulknife", "rogue"], all)?.automation).toBe(soulknife);
    expect(pickAutomation([soulknife, plain], ["psi-warrior", "fighter"], all)).toEqual({ automation: plain, origin: "subclass:psi-warrior" });
  });
  it("sin dueño, basta con que el personaje tenga la clase", () => {
    expect(pickAutomation([soulknife], null, all)?.automation).toBe(soulknife);
    expect(pickAutomation([soulknife], null, ["class:wizard"])).toBeNull();
  });
  it("las que se llaman igual se distinguen por quién las da, y CAT tiene que encontrar la misma", () => {
    const of = (sourceType: string): Automation => ({ source: "cpr", rules: "2024", sourceType });
    const [elf, old] = [of("race:elf"), of("subclass:great-old-one")];
    const warlock = ["race:elf", "class:warlock", "subclass:great-old-one"];
    expect(pickAutomation([elf, old], ["great-old-one", "warlock"], warlock)).toEqual({ automation: old, origin: "subclass:great-old-one" });
    expect(pickAutomation([of("class:cleric"), of("class:druid")], ["druid"], ["class:druid"])).toEqual({ automation: of("class:druid"), origin: "class:druid" });
    expect(pickAutomation([elf], ["great-old-one", "warlock"], warlock)).toBeNull();
    // Un rasgo de especie
    expect(pickAutomation([old, elf], null, ["race:elf"])).toEqual({ automation: elf, origin: "race:elf" });
    // Sin saber quién lo da, CAT se quedaría con la primera: mejor no automatizar
    const plain2: Automation = { source: "cpr", rules: "2024" };
    expect(pickAutomation([elf, plain2], null, ["class:warlock"])).toBeNull();
  });
  it("el identificador puede venir como valor por defecto; lo que no se entiende no descarta", () => {
    expect(pickAutomation([{ source: "cpr", config: { classIdentifier: { default: "rogue" } } }], ["wizard"], all)).toBeNull();
    const odd: Automation = { source: "cpr", config: { classIdentifier: { default: 3 } } };
    expect(pickAutomation([odd], ["wizard"], all)?.automation).toBe(odd);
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
      [MODULE_ID]: { instanceId: "i", hash: "h", automation: { source: "cpr", version: "2", flags: ["dnd5e.y", "cat.automation", "midi-qol.z"] } },
      "mi-modulo": { a: 1 }, dnd5e: { x: 1, y: 2 }, cat: { automation: { source: "cpr", version: "2" } }, "midi-qol": { z: 1 },
    });
  });
  it("un icono genérico deja sitio al de la automatización, y se queda el texto que solo añade notas", () => {
    const o = giveBack({ ...before, img: "icons/svg/item-bag.svg" }, { ...after, system: { ...after.system, description: { value: "<p>Texto</p><p>Nota</p>" } } }, null) as { img: string; system: Rec };
    expect(o.img).toBe("cpr.webp");
    expect(o.system.description).toEqual({ value: "<p>Texto</p><p>Nota</p>" });
    expect(o.system.uses).toEqual({ max: "@prof", spent: 5 });
  });
  it("un arma mejorada sigue mejorada: la automatización no trae su bonificador", () => {
    const flags = (bonus?: number) => ({ [MODULE_ID]: { instanceId: "i", ...(bonus ? { bonus } : {}) } });
    const auto = { ...after, type: "weapon", system: { ...after.system, magicalBonus: "", properties: ["ver"], rarities: [] } };
    const of = (bonus?: number) => (giveBack({ ...before, type: "weapon", flags: flags(bonus) }, auto, null) as { system: Rec }).system;
    expect(of(2)).toMatchObject({ magicalBonus: "2", properties: ["ver", "mgc"], rarities: ["rare"] });
    expect(of()).toMatchObject({ magicalBonus: "", properties: ["ver"], rarities: [] });
  });
  it("no deja en el objeto el origen que se le presta para que CAT lo reconozca", () => {
    const o = giveBack(before, { ...after, flags: { ...after.flags, dnd5e: { advancementOrigin: "x.y" } } }, null) as { flags: Rec };
    expect(o.flags.dnd5e).toEqual({ x: 1 });
  });
  it("si la automatización no lleva usos, se queda el contador que había; y no toca lo que recibe", () => {
    const o = giveBack(before, { ...after, system: { ...after.system, uses: { max: "", spent: 0 } } }, null) as { system: Rec };
    expect(o.system.uses).toEqual({ max: "5", spent: 5 });
    expect([before, after]).toEqual(copies);
  });
});

describe("marcas e informe", () => {
  it("al sustituir el objeto se van las marcas de la automatización, menos lo que configuró el jugador", () => {
    const cat = { automation: { source: "cpr" }, macros: 1, config: { a: 1 }, ignoreItem: true, embeddedMacros: [1] };
    const flags = { cat, "midi-qol": { z: 1 }, otro: { suyo: 1, traido: 1 } };
    expect(cleanFlags(flags, { source: "cpr", version: "2", flags: ["cat.automation", "cat.macros", "midi-qol.z", "otro.traido"] }))
      .toEqual({ cat: { config: { a: 1 }, ignoreItem: true, embeddedMacros: [1] }, otro: { suyo: 1 } });
    // Sin automatizar por Roll2Go, solo se va la marca de automatizado
    expect(cleanFlags({ cat, "midi-qol": {} }, null)).toEqual({ cat: { macros: 1, config: { a: 1 }, ignoreItem: true, embeddedMacros: [1] }, "midi-qol": {} });
    expect(cleanFlags({ cat: { automation: {} } }, null)).toEqual({});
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

// ---------- con un CAT falso que hace lo que hace el de verdad ----------

type Doc = Rec & { _id: string; name: string; type: string; system: Rec; flags: Rec; effects: unknown[] };
const doc = (_id: string, type: string, system: Rec, mark: Rec = {}): Doc => ({
  _id, name: _id, type, img: "mio.webp", folder: null, system, effects: [], flags: { [MODULE_ID]: { instanceId: `i-${_id}`, sent: "s", ...(type === "feat" ? { source5e: OFFICIAL, owners: ["psi", "fighter"] } : {}), ...mark } },
});
const set = (target: Rec, path: string, v: unknown) => {
  const keys = path.split(".");
  let o = target;
  for (const k of keys.slice(0, -1)) o = (o[k] = isRec(o[k]) ? o[k] : {}) as Rec;
  o[keys.at(-1)!] = v;
};

/** Personaje en memoria. Cada objeto lleva la huella de lo que guarda, salvo los que ya la traigan. */
function world(docs: Doc[]) {
  const items = new Map(docs.map((d) => {
    const mark = d.flags[MODULE_ID] as Rec;
    if (!("hash" in mark)) mark.hash = fingerprint(d);
    return [d._id, d];
  }));
  const flags: Rec = { [MODULE_ID]: { characterId: "c" } };
  const view = (d: Doc) => ({ ...structuredClone(d), id: d._id, actor, toObject: () => structuredClone(d), updateSource: (c: Rec) => Object.entries(c).forEach(([k, v]) => set(d, k, v)) }) as unknown as FoundryItem;
  const actor = {
    id: "actor", system: {}, flags, items: { [Symbol.iterator]: () => [...items.values()].map(view)[Symbol.iterator](), get: (id: string) => (items.has(id) ? view(items.get(id)!) : undefined) },
    toObject: () => structuredClone({ flags, system: {}, items: [...items.values()] }),
    update: async (data: Rec) => Object.entries(data).forEach(([k, v]) => set(actor as unknown as Rec, k, structuredClone(v))),
    updateEmbeddedDocuments: async (_: string, data: Rec[], options?: Rec) => data.forEach((d) => {
      if (options?.recursive === false) return void items.set(String(d._id), structuredClone(d) as Doc);
      for (const [k, v] of Object.entries(d)) if (k !== "_id") set(items.get(String(d._id))!, k, structuredClone(v));
    }),
    createEmbeddedDocuments: async (_: string, data: Doc[]) => data.forEach((d) => items.set(d._id, structuredClone(d))),
    deleteEmbeddedDocuments: async (_: string, ids: string[]) => ids.forEach((id) => items.delete(id)),
  } as unknown as FoundryActor;
  const mark = (id: string) => items.get(id)!.flags[MODULE_ID] as Rec;
  return { actor, items, mark, automating: () => (actor.flags[MODULE_ID] as Rec).automating };
}

const addScale = (d: Doc) => ((d.system.advancement ??= {}) as Rec).cpr = { type: "ScaleValue" };
function fakeCat(w: ReturnType<typeof world>, fail: Record<string, () => void> = {}) {
  const seen: unknown[] = [];
  const cat: Automator = {
    list: () => [{ source: "cpr", version: "2" }],
    apply: async (i) => {
      seen.push(structuredClone(w.automating()));
      if (fail[i.id]) return fail[i.id]();
      const old = w.items.get(i.id)!;
      w.items.set(i.id, { ...old, folder: null, system: { ...old.system, ability: "", requirements: "", prepared: 1, uses: { max: "3", spent: 0 }, activities: { x: {} } }, flags: { cat: { automation: { source: "cpr", version: "2" } } } });
      addScale(w.items.get("sub")!);
    },
    addScales: async () => void addScale(w.items.get("sub")!),
  };
  return { cat, seen };
}
const party = (mark: Rec = {}) => [
  doc("cls", "class", { identifier: "fighter" }), doc("sub", "subclass", { identifier: "psi", classIdentifier: "fighter" }, mark),
  ...["a", "b", "c"].map((id) => doc(id, "feat", { requirements: "Psi", uses: { max: "5", spent: 2 } })),
];
const edited = (w: ReturnType<typeof world>) => [...takeSnapshot(w.actor).items.values()].filter((i) => i.edited).map((i) => i.id);

describe("automatizar", () => {
  it("queda automatizado, con lo del jugador y sin parecer editado, tampoco la subclase que recibe la escala", async () => {
    const w = world(party());
    const { cat, seen } = fakeCat(w);
    expect(await automate(w.actor, cat)).toEqual({ applied: 3, failed: [] });
    expect(w.items.get("a")).toMatchObject({ system: { requirements: "Psi", uses: { max: "3", spent: 2 }, activities: { x: {} } } });
    expect(w.mark("a")).toMatchObject({ instanceId: "i-a", sent: "s", automation: { source: "cpr", version: "2", flags: ["cat.automation"] } });
    expect(edited(w)).toEqual([]);
    // Mientras tanto, el personaje guarda las marcas; al terminar, no
    expect(seen[0]).toMatchObject({ a: { instanceId: "i-a" }, b: { instanceId: "i-b" }, c: { instanceId: "i-c" } });
    expect(w.automating()).toBeNull();
    // La segunda vez no hay nada que hacer
    expect(await automate(w.actor, cat)).toEqual({ applied: 0, failed: [] });
    expect(seen).toHaveLength(3);
  });

  it.each<[string, (w: ReturnType<typeof world>) => void]>([
    ["da un error", () => { throw new Error("no"); }],
    ["no hace nada", () => {}],
    ["borra el objeto", (w) => void w.items.delete("b")],
    ["lo cambia y no termina", (w) => { w.items.get("b")!.flags = {}; throw new Error("no"); }],
    ["cambia su tipo", (w) => { Object.assign(w.items.get("b")!, { type: "loot", flags: { cat: { automation: { source: "cpr" } } } }); }],
  ])("si CAT %s, ese objeto queda como estaba y los demás se automatizan", async (_, broken) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world(party());
    const copy = structuredClone(w.items.get("b"));
    const { cat } = fakeCat(w, { b: () => broken(w) });
    expect(await automate(w.actor, cat)).toEqual({ applied: 2, failed: ["i-b"] });
    expect(w.items.get("b")).toEqual(copy);
    expect(liveSource(w.items.get("c")!.flags)).toBe("cpr");
    expect(w.automating()).toBeNull();
    vi.restoreAllMocks();
  });

  it("CAT recibe de qué subclase es el rasgo, y no queda escrito", async () => {
    const w = world(party());
    const { cat } = fakeCat(w);
    const origins: unknown[] = [];
    const { apply } = cat;
    cat.apply = async (i, a) => { origins.push(w.items.get(i.id)!.flags.dnd5e); await apply(i, a); };
    await automate(w.actor, cat);
    expect(origins[0]).toMatchObject({ advancementOrigin: expect.stringMatching(/^sub\./) });
    expect(w.items.get("a")!.flags).not.toHaveProperty("dnd5e.advancementOrigin");
  });

  it("mientras se automatiza, no empieza otra importación del mismo personaje", async () => {
    const w = world(party());
    const { cat } = fakeCat(w);
    const { apply } = cat;
    const busy: boolean[] = [];
    cat.apply = async (i, a) => { busy.push(running.has("actor")); await apply(i, a); };
    await automate(w.actor, cat);
    expect(busy[0]).toBe(true);
    expect(running.has("actor")).toBe(false);
  });

  it("si tampoco se puede devolver el objeto, las marcas se quedan en el personaje para repararlo al reimportar", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const w = world(party());
    const { cat } = fakeCat(w, { b: () => {
      w.items.delete("b");
      (w.actor as unknown as Rec).createEmbeddedDocuments = async () => { throw new Error("tampoco"); };
    } });
    await expect(automate(w.actor, cat)).rejects.toThrow("tampoco");
    expect(w.automating()).toMatchObject({ b: { instanceId: "i-b" } });
    vi.restoreAllMocks();
  });

  it("una subclase editada a mano sigue editada", async () => {
    const w = world(party({ hash: "otra" }));
    await automate(w.actor, fakeCat(w).cat);
    expect(edited(w)).toEqual(["sub"]);
  });

  it("al sustituir la subclase, la escala vuelve por los rasgos automatizados de antes", async () => {
    const w = world(party());
    const { cat } = fakeCat(w);
    await automate(w.actor, cat);
    const clean = doc("sub", "subclass", { identifier: "psi", classIdentifier: "fighter" });
    (clean.flags[MODULE_ID] as Rec).hash = fingerprint(clean);
    w.items.set("sub", clean);
    // También sin automatizar nada: con la opción quitada o sin permiso, lo que ya lo estaba tiene que seguir funcionando
    await refreshScales(w.actor, cat);
    expect(w.items.get("sub")!.system.advancement).toHaveProperty("cpr");
    expect(edited(w)).toEqual([]);
  });

  it("actualizar la automatización desde CAT no cuenta como editar; si ya estaba editado, lo sigue estando", async () => {
    const w = world(party());
    const update = async (id: string) => {
      const old = w.items.get(id)!;
      const changes: Rec = { ...structuredClone(old), system: { nuevo: 1 }, flags: { cat: { automation: { source: "cpr", version: "3" }, macros: 1 } } };
      const options: Rec = { recursive: false };
      const view = () => w.actor.items.get(id) as never;
      keepMark(view(), changes, options);
      w.items.set(id, changes as Doc);
      await rehash(view(), options, true);
    };
    await update("a");
    expect(edited(w)).toEqual([]);
    expect(w.mark("a")).toMatchObject({ instanceId: "i-a", automation: { source: "cpr", version: "3", flags: ["cat.automation", "cat.macros"] } });
    w.mark("b").hash = "otra";
    await update("b");
    expect(edited(w)).toEqual(["b"]);
  });

  it("actualizar a mano la automatización de un arma mejorada no le quita la mejora", () => {
    const replace = (bonus?: number) => {
      const changes: Rec = { system: { magicalBonus: "", properties: ["ver"] }, flags: { cat: { automation: { source: "cpr", version: "3" } } } };
      const flags = { [MODULE_ID]: { instanceId: "i", ...(bonus ? { bonus } : {}) } };
      keepMark({ type: "weapon", flags, toObject: () => ({ name: "", system: {} }) } as never, changes, { recursive: false });
      return changes.system;
    };
    expect(replace(1)).toEqual({ magicalBonus: "1", properties: ["ver", "mgc"], rarities: ["uncommon"] });
    expect(replace()).toEqual({ magicalBonus: "", properties: ["ver"] });
  });
  it("si otro módulo sustituye el objeto, conserva la marca de Roll2Go", () => {
    const flags = { [MODULE_ID]: { instanceId: "i" }, x: {} };
    const replaced: Rec = { flags: { cat: {} } };
    keepMark({ flags, toObject: () => ({ name: "", system: {} }) } as never, replaced, { recursive: false });
    expect(replaced.flags).toEqual({ cat: {}, [MODULE_ID]: { instanceId: "i" } });
    const partial: Rec = { flags: { cat: {} } };
    keepMark({ flags, toObject: () => ({ name: "", system: {} }) } as never, partial, {});
    const noFlags: Rec = { system: {} };
    keepMark({ flags, toObject: () => ({ name: "", system: {} }) } as never, noFlags, { recursive: false });
    expect([partial, noFlags]).toEqual([{ flags: { cat: {} } }, { system: {} }]);
  });
});

describe("si se puede usar CAT", () => {
  const api = { updateItem: vi.fn(), updateScales: vi.fn(), getMassApplyAutomations: () => [], sortByPriority: (l: unknown) => l, getAutomationSources: () => ["chris-premades", "ddb-importer"], getSourceName: (s: string) => `Título de ${s}` };
  const stub = ({ active = ["cat", "chris-premades"], utils = api as Rec, role = 4, need = 4 as unknown } = {}) => {
    vi.stubGlobal("game", { modules: { get: (id: string) => ({ active: active.includes(id) }) }, user: { role }, settings: { get: () => { if (need instanceof Error) throw need; return need; } } });
    vi.stubGlobal("cat", { utils: { automationUtils: utils } });
  };
  afterEach(() => vi.unstubAllGlobals());

  it("si CAT falla al buscar, no hay automatizaciones, y la ventana sigue funcionando", () => {
    for (const bad of [() => { throw new Error("CAT"); }, () => undefined]) {
      stub({ utils: { ...api, getMassApplyAutomations: bad } });
      expect((automator() as Automator).list({} as FoundryItem)).toEqual([]);
    }
  });
  it("cada motivo por el que no", () => {
    stub({ active: [] });
    expect(automator()).toBe("missing");
    expect(scaler()).toBeNull();
    stub({ utils: { ...api, updateItem: undefined } });
    expect(automator()).toBe("version");
    stub({ need: new Error("no existe") });
    expect(automator()).toBe("version");
    // Una fuente apuntada en los ajustes de CAT pero sin instalar no cuenta
    stub({ active: ["cat"] });
    expect(automator()).toBe("noSources");
    stub({ role: 1 });
    expect(automator()).toBe("permission");
    expect(scaler()).not.toBeNull();
    stub({ role: 1, need: 1 });
    expect(automator()).toMatchObject({ apply: expect.any(Function) });
    vi.stubGlobal("cat", undefined);
    expect(automator()).toBe("version");
  });
  it("aplica la elegida como parte de varias", async () => {
    stub();
    const i = { id: "a" } as FoundryItem;
    await (automator() as Automator).apply(i, { source: "gps", rules: "2024" });
    expect(api.updateItem).toHaveBeenCalledWith(i, { source: "gps", rules: "2024", massApply: true });
  });
  it("nombres cortos de las fuentes; los de otras, su título", () => {
    stub();
    expect(["chris-premades", "gambits-premades", "midi-qol", "otra"].map(sourceLabel)).toEqual(["CPR", "Gambit's", "Midi-QoL", "Título de otra"]);
  });
});
