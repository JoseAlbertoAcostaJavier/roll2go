import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyPlan } from "@/foundry-module/src/apply";
import type { ImportPlan } from "@/foundry-module/src/plan";
import type { Rec } from "@/foundry-module/src/types";

// Un actor en memoria con las dos operaciones de FoundryVTT que usa el módulo
function fakeActor(id: string, fail: { create?: number; update?: boolean } = {}) {
  const items = new Map<string, Rec>([["mine", { _id: "mine" }]]);
  const updates: { data: Rec; options?: Rec }[] = [];
  const steps: string[] = [];
  const actor = {
    id, name: "Antes", type: "character", isOwner: true, img: "a.png", system: {},
    items: Object.assign({ [Symbol.iterator]: () => items.values() }, { get: (i: string) => items.get(i) }),
    toObject: () => ({ name: "Antes", img: "a.png", system: { details: { xp: 5 } } }),
    update: async (data: Rec, options?: Rec) => {
      steps.push("update");
      if (fail.update && !options) throw new Error("no se puede");
      updates.push({ data, options });
    },
    createEmbeddedDocuments: async (_: string, data: Rec[]) => {
      steps.push("create");
      const kept = data.slice(0, fail.create ?? data.length);
      for (const i of kept) items.set(String(i._id), i);
      return kept;
    },
    deleteEmbeddedDocuments: async (_: string, ids: string[]) => ids.forEach((i) => items.delete(i)),
  };
  return { actor: actor as unknown as FoundryActor, items, updates, steps };
}
const plan = (): ImportPlan => {
  const items = ["a", "b"].map((_id) => ({ _id, name: _id, type: "feat", system: { description: { value: "<script>x</script>ok" } } })) as unknown as ImportPlan["items"];
  return {
    actorUpdate: { name: "Elara", "system.details.biography.value": "<p>hola</p><script>x</script>" },
    items, create: items, update: [], remove: [], changes: [], keepDamage: null, lines: [], report: [], warnings: [], originalClass: "a",
  };
};
const origin = { characterId: "c", url: "http://r/c", updatedAt: "hoy" };

beforeEach(() => {
  vi.stubGlobal("foundry", { utils: { cleanHTML: (s: string) => s.replace(/<script>.*?<\/script>/g, "") } });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("applyPlan", () => {
  it("crea los objetos, después actualiza el actor, y limpia el HTML", async () => {
    const { actor, items, updates, steps } = fakeActor("1");
    expect(await applyPlan(actor, plan(), origin, null)).toEqual({ ok: true, portraitFailed: false });
    expect(steps).toEqual(["create", "update"]);
    expect(items.get("a")).toMatchObject({ system: { description: { value: "ok" } } });
    expect(updates[0].data).toEqual({
      name: "Elara", "system.details.biography.value": "<p>hola</p>", "system.details.originalClass": "a", "flags.roll2go-importer": origin,
    });
  });
  it.each([["FoundryVTT descarta un objeto", { create: 1 }], ["falla el actor", { update: true }]])("%s: todo vuelve a como estaba", async (_, fail) => {
    const { actor, items, updates } = fakeActor("2", fail);
    expect(await applyPlan(actor, plan(), origin, null)).toMatchObject({ ok: false, restored: true });
    expect([...items.keys()]).toEqual(["mine"]);
    expect(updates).toEqual([{ data: { name: "Antes", img: "a.png", system: { details: { xp: 5 } } }, options: { recursive: false, diff: false } }]);
  });
  it("dos a la vez sobre el mismo personaje: la segunda no empieza", async () => {
    const { actor, steps } = fakeActor("3");
    const results = await Promise.all([applyPlan(actor, plan(), origin, null), applyPlan(actor, plan(), origin, null)]);
    expect(results.map((r) => r.ok)).toEqual([true, false]);
    expect(steps).toEqual(["create", "update"]);
  });
});
