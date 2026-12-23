import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyPlan } from "@/foundry-module/src/apply";
import { MODULE_ID } from "@/foundry-module/src/convert/context";
import { fingerprint } from "@/foundry-module/src/fingerprint";
import type { ImportPlan } from "@/foundry-module/src/plan";
import type { ItemSource, Rec } from "@/foundry-module/src/types";

type Step = "pending" | "updateItems" | "create" | "remove" | "actor" | "hp" | "hashes" | "done" | "portrait";

/**
 * Un actor en memoria con las operaciones de FoundryVTT que usa el módulo. `fail`: el paso que da error. Los PG máximos los
 * «calcula» como 10 por objeto de clase, para ver que el daño se aplica después.
 */
function fakeActor(id: string, fail: { at?: Step; dropOnCreate?: boolean; restore?: boolean } = {}) {
  const items = new Map<string, Rec>([
    ["mine", { _id: "mine", name: "Botín", type: "loot", system: {}, flags: {} }],
    ["old", { _id: "old", name: "Viejo", type: "feat", system: { description: { value: "antes" } }, flags: { [MODULE_ID]: { instanceId: "o" } } }],
    ["gone", { _id: "gone", name: "Quitado", type: "spell", system: {}, flags: { [MODULE_ID]: { instanceId: "g" } } }],
  ]);
  const flags: Rec = {};
  const system: Rec = { details: { xp: 5 }, attributes: { hp: { value: 0, max: 0 } } };
  const steps: string[] = [];
  let restoring = false;
  const step = (name: string) => {
    steps.push(name);
    if (restoring && fail.restore) throw new Error("tampoco");
    // Un fallo pasajero: al deshacer, el mismo paso ya funciona
    if (!restoring && fail.at === name) {
      fail.at = undefined;
      throw new Error(`falla ${name}`);
    }
  };
  const live = () => {
    const level = [...items.values()].filter((i) => i.type === "class").length;
    (system.attributes as Rec).hp = { ...((system.attributes as Rec).hp as Rec), max: level * 10 };
  };
  const toObject = () => structuredClone({ name: actor.name, img: actor.img, system, flags, items: [...items.values()] });
  const actor = {
    id, name: "Antes", type: "character", isOwner: true, img: "a.png", system, flags,
    items: Object.assign({ [Symbol.iterator]: () => items.values() }, {
      get: (i: string) => (items.has(i) ? { ...items.get(i), toObject: () => structuredClone(items.get(i)) } : undefined),
    }),
    toObject,
    update: async (data: Rec, options?: Rec) => {
      if (options?.recursive === false) {
        restoring = true;
        step("restoreActor");
        Object.assign(actor, { name: data.name, img: data.img });
        Object.assign(system, data.system);
        for (const k of Object.keys(flags)) delete flags[k];
        Object.assign(flags, data.flags);
        return;
      }
      const mark = data[`flags.${MODULE_ID}.pending`];
      step(mark === true ? "pending" : mark === false ? "done" : "system.attributes.hp.value" in data || Object.keys(data).some((k) => k.startsWith("system.spells.")) ? "hp" : "img" in data && Object.keys(data).length === 1 ? "portrait" : "actor");
      for (const [k, v] of Object.entries(data)) {
        if (k === "name") actor.name = v as string;
        else if (k === "img") actor.img = v as string;
        else if (k.startsWith(`flags.${MODULE_ID}`)) {
          const key = k.split(".").slice(2).join(".");
          if (key) flags[MODULE_ID] = { ...(flags[MODULE_ID] as Rec), [key]: v };
          else flags[MODULE_ID] = { ...(flags[MODULE_ID] as Rec), ...(v as Rec) };
        } else if (k === "system.attributes.hp.value") ((system.attributes as Rec).hp as Rec).value = v;
        else if (/^system\.spells\.\w+\.value$/.test(k)) ((system.spells as Rec)[k.split(".")[2]] as Rec).value = v;
      }
    },
    createEmbeddedDocuments: async (_: string, data: Rec[]) => {
      step(restoring ? "recreate" : "create");
      const kept = fail.dropOnCreate ? data.slice(1) : data;
      for (const i of kept) items.set(String(i._id), structuredClone(i));
      live();
      return kept;
    },
    updateEmbeddedDocuments: async (_: string, data: Rec[]) => {
      const hashes = data.every((d) => `flags.${MODULE_ID}.hash` in d);
      const play = !hashes && data.every((d) => Object.keys(d).some((k) => k.includes(".")));
      step(restoring ? "revert" : hashes ? "hashes" : play ? "play" : "updateItems");
      for (const d of data) {
        const had = items.get(String(d._id));
        if (!had) continue;
        if (play) {
          // Actualización parcial con rutas («system.uses.spent»)
          const next = structuredClone(had);
          for (const [path, v] of Object.entries(d)) {
            if (path === "_id") continue;
            const keys = path.split(".");
            let o = next as Rec;
            for (const k of keys.slice(0, -1)) o = (o[k] ??= {}) as Rec;
            o[keys.at(-1)!] = v;
          }
          items.set(String(d._id), next);
        }
        else if (hashes) items.set(String(d._id), { ...had, flags: { ...(had.flags as Rec), [MODULE_ID]: { ...((had.flags as Rec)[MODULE_ID] as Rec), hash: d[`flags.${MODULE_ID}.hash`] } } });
        else items.set(String(d._id), structuredClone(d));
      }
      return data;
    },
    deleteEmbeddedDocuments: async (_: string, ids: string[]) => {
      step(restoring ? "undoCreate" : "remove");
      ids.forEach((i) => items.delete(i));
      live();
    },
  };
  return { actor: actor as unknown as FoundryActor, items, flags, system, steps, snapshot: toObject() };
}

const feat = (_id: string, name: string, extra: Rec = {}) =>
  ({ _id, name, type: "feat", system: { description: { value: "<script>x</script>ok" } }, flags: { [MODULE_ID]: { instanceId: _id, sent: "s" } }, ...extra }) as unknown as ItemSource;
function plan(extra: Partial<ImportPlan> = {}): ImportPlan {
  const create = [feat("a", "A"), { ...feat("c", "Mago"), type: "class" } as ItemSource];
  const update = [feat("old", "Viejo", { system: { description: { value: "después" } } })];
  return {
    actorUpdate: { name: "Elara", "system.details.biography.value": "<p>hola</p><script>x</script>" },
    items: [...create, ...update], create, update, remove: ["gone"], changes: [], keepDamage: null, keepSlotsUsed: null, play: [], lines: ["l1"], report: [], warnings: [],
    originalClass: "c", ...extra,
  };
}
const origin = { characterId: "c", url: "http://r/c", updatedAt: "hoy" };
const picker = { createDirectory: vi.fn(async () => null), upload: vi.fn(async () => ({ path: "worlds/w/roll2go/1.png" })) };

beforeEach(() => {
  vi.stubGlobal("foundry", { utils: { cleanHTML: (s: string) => s.replace(/<script>.*?<\/script>/g, "") }, applications: { apps: { FilePicker: { implementation: picker } } } });
  vi.stubGlobal("game", { world: { id: "w" } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("applyPlan", () => {
  it("en orden: marca en curso, actualizar, quitar, crear, actor, huellas y fin; el HTML limpio", async () => {
    const { actor, items, flags, steps } = fakeActor("1");
    expect(await applyPlan(actor, plan(), origin, null)).toEqual({ ok: true, portraitFailed: false });
    // Quitar antes de crear: un objeto que cambia de tipo se quita y se vuelve a crear con el mismo id
    expect(steps).toEqual(["pending", "updateItems", "remove", "create", "actor", "hashes", "done"]);
    expect([...items.keys()].sort()).toEqual(["a", "c", "mine", "old"]);
    expect(items.get("a")).toMatchObject({ system: { description: { value: "ok" } } });
    expect(items.get("old")).toMatchObject({ system: { description: { value: "después" } } });
    // La huella es la de lo que quedó guardado
    const a = items.get("a")!;
    expect((a.flags as Rec)[MODULE_ID]).toMatchObject({ hash: fingerprint(a as never) });
    expect(flags[MODULE_ID]).toMatchObject({ ...origin, lines: ["l1"], pending: false });
    expect(actor.name).toBe("Elara");
  });

  it("el daño conservado se aplica sobre el máximo que calcula FoundryVTT", async () => {
    const { actor, system, steps } = fakeActor("2");
    await applyPlan(actor, plan({ keepDamage: 3 }), origin, null);
    expect(steps).toContain("hp");
    expect(((system.attributes as Rec).hp as Rec).value).toBe(7);
  });

  it("los espacios gastados se conservan sobre los nuevos máximos", async () => {
    const { actor, system } = fakeActor("2b");
    system.spells = { spell1: { value: 0, max: 3 }, spell2: { value: 0, max: 1 } };
    await applyPlan(actor, plan({ keepSlotsUsed: { spell1: 2, spell2: 0 } }), origin, null);
    expect(system.spells).toEqual({ spell1: { value: 1, max: 3 }, spell2: { value: 1, max: 1 } });
  });

  it("un nivel de espacios que aparece al subir de nivel empieza lleno", async () => {
    const { actor, system } = fakeActor("2c");
    system.spells = { spell1: { value: 0, max: 4 }, spell2: { value: 0, max: 2 }, spell3: { value: 0, max: 0 } };
    await applyPlan(actor, plan({ keepSlotsUsed: { spell1: 1 } }), origin, null);
    expect(system.spells).toEqual({ spell1: { value: 3, max: 4 }, spell2: { value: 2, max: 2 }, spell3: { value: 0, max: 0 } });
  });

  it("los cambios solo de partida se escriben sin sustituir el objeto, y se deshacen si falla", async () => {
    const ok = fakeActor("2d");
    await applyPlan(ok.actor, plan({ play: [{ _id: "old", "system.prepared": 1 }] }), origin, null);
    expect(ok.steps).toContain("play");
    const bad = fakeActor("2e", { at: "actor" });
    expect(await applyPlan(bad.actor, plan({ play: [{ _id: "old", "system.prepared": 1 }] }), origin, null)).toMatchObject({ ok: false, restored: true });
    expect(bad.items.get("old")).toEqual(bad.snapshot.items.find((i) => i._id === "old"));
  });

  it.each<Step>(["pending", "updateItems", "create", "remove", "actor", "hp", "hashes"])("si falla «%s», todo queda como estaba", async (at) => {
    const { actor, items, flags, snapshot } = fakeActor(`3${at}`, { at });
    const result = await applyPlan(actor, plan({ keepDamage: 1 }), origin, null);
    expect(result).toMatchObject({ ok: false, restored: true });
    expect([...items.values()].sort((x, y) => String(x._id).localeCompare(String(y._id)))).toEqual(snapshot.items.sort((x, y) => String(x._id).localeCompare(String(y._id))));
    expect(flags).toEqual(snapshot.flags);
    expect(actor.name).toBe("Antes");
  });

  it("si falla tras volver a crear un objeto que cambió de tipo, vuelve el de antes", async () => {
    const { actor, items, snapshot } = fakeActor("4c", { at: "actor" });
    const create = [{ ...feat("gone", "Cambiado"), type: "weapon" } as ItemSource];
    expect(await applyPlan(actor, plan({ create, update: [], remove: ["gone"] }), origin, null)).toMatchObject({ ok: false, restored: true });
    expect(items.get("gone")).toEqual(snapshot.items.find((i) => i._id === "gone"));
  });

  it("lo gastado no pasa del máximo que calcula FoundryVTT, aunque sea una fórmula", async () => {
    const { actor, items } = fakeActor("4b");
    const update = [{ ...feat("old", "Viejo"), system: { uses: { max: "1", spent: 3 } } } as unknown as ItemSource];
    await applyPlan(actor, plan({ update, create: [], remove: [] }), origin, null);
    expect((items.get("old")!.system as Rec).uses).toMatchObject({ spent: 1 });
  });

  it("si al máximo le falta la escala que pone CAT, lo gastado espera: 0 no es su máximo", async () => {
    const { actor, items } = fakeActor("4c");
    const { get } = actor.items;
    // dnd5e calcula como 0 la fórmula a la que le falta la escala
    actor.items.get = (id: string) => {
      const item = get(id) as FoundryItem | undefined;
      return item && id === "old" ? { ...item, system: { uses: { ...((items.get("old")!.system as Rec).uses as Rec), max: 0 } } } as never : item as never;
    };
    const update = [{ ...feat("old", "Viejo"), system: { uses: { max: "@scale.zealot.dice", spent: 3 } } } as unknown as ItemSource];
    await applyPlan(actor, plan({ update, create: [], remove: [] }), origin, null);
    expect((items.get("old")!.system as Rec).uses).toMatchObject({ spent: 3 });
  });

  it("FoundryVTT descarta un objeto sin decir nada: también se deshace", async () => {
    const { actor, items } = fakeActor("4", { dropOnCreate: true });
    expect(await applyPlan(actor, plan(), origin, null)).toMatchObject({ ok: false, restored: true });
    expect(items.has("c")).toBe(false);
  });

  it("si tampoco se puede deshacer, se dice y la marca «en curso» se queda", async () => {
    const { actor, flags } = fakeActor("5", { at: "actor", restore: true });
    expect(await applyPlan(actor, plan(), origin, null)).toMatchObject({ ok: false, restored: false });
    expect(flags[MODULE_ID]).toMatchObject({ pending: true });
  });

  it("el retrato va al final; si falla, es un aviso y no se deshace nada", async () => {
    const ok = fakeActor("6");
    const blob = new Blob(["x"], { type: "image/png" });
    expect(await applyPlan(ok.actor, plan(), origin, blob)).toEqual({ ok: true, portraitFailed: false });
    expect(ok.steps.at(-1)).toBe("portrait");
    expect(ok.actor.img).toBe("worlds/w/roll2go/1.png");
    picker.upload.mockRejectedValueOnce(new Error("sin permiso"));
    const bad = fakeActor("7");
    expect(await applyPlan(bad.actor, plan(), origin, blob)).toEqual({ ok: true, portraitFailed: true });
    expect(bad.actor.name).toBe("Elara");
  });

  it("tras un corte al automatizar, los objetos recuperan su marca antes de nada, aunque esta vez no se importen", async () => {
    const { actor, items, flags } = fakeActor("7b");
    const mark = { instanceId: "o", sent: "s", hash: "h" };
    flags[MODULE_ID] = { automating: { old: mark, borrado: mark } };
    (items.get("old") as Rec).flags = { cat: {} };
    await applyPlan(actor, plan({ create: [], update: [], remove: [] }), origin, null);
    expect(items.get("old")!.flags).toEqual({ cat: {}, [MODULE_ID]: { instanceId: "o", sent: null, hash: null } });
    expect(flags[MODULE_ID]).toMatchObject({ automating: null });
  });

  it("dos a la vez sobre el mismo personaje: la segunda no empieza", async () => {
    const { actor, steps } = fakeActor("8");
    const results = await Promise.all([applyPlan(actor, plan(), origin, null), applyPlan(actor, plan(), origin, null)]);
    expect(results.map((r) => r.ok)).toEqual([true, false]);
    expect(steps.filter((s) => s === "pending")).toHaveLength(1);
  });
});
