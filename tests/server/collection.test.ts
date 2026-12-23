import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const db = await vi.hoisted(async () => (await import("./fakeDb")).createFakeDb());
// Como la caché de Next: guarda lo que sale bien y deja pasar los fallos
const cache = vi.hoisted(() => new Map<string, unknown>());
vi.mock("next/cache", () => ({
  unstable_cache: (fn: () => Promise<unknown>, key: string[]) => async () => {
    const k = key.join();
    if (!cache.has(k)) cache.set(k, await fn());
    return cache.get(k);
  },
}));
vi.mock("@/lib/models/mongodb", () => ({ connectDB: async () => {} }));
vi.doMock("@/lib/models/ImportBase", () => ({ ImportBase: db.model("ImportBase"), ImportSource: db.model("ImportSource") }));

const { listCollection, loadDependencies, openBrew } = await import("@/lib/server/books/collection");

const ROOT = "https://raw.githubusercontent.com/TheGiddyLimit/homebrew/master/";
const ODD = "feat/Ana & Co; Dotes #1.json";
const files: Record<string, string> = {
  [ODD]: JSON.stringify({ _meta: { sources: [{ json: "DOT" }] }, feat: [{ name: "Uno", source: "DOT" }] }),
  "class/Ana; Vigías.json": "x".repeat(8 * 1024 * 1024 + 10),
  ...Object.fromEntries(Array.from({ length: 7 }, (_, i) => [`monster/Dep ${i}.json`, JSON.stringify({ monster: [{ name: `M${i}`, source: `D${i}` }] })])),
};
const paths = Object.keys(files);
const INDEX: Record<string, unknown> = {
  props: { feat: { [ODD]: "feat" }, class: { "class/Ana; Vigías.json": "class" }, monster: Object.fromEntries(paths.slice(2).map((p) => [p, "monster"])) },
  sources: { DOT: ODD, ...Object.fromEntries(paths.slice(2).map((p, i) => [`D${i}`, p])) }, meta: {}, timestamps: {},
};
let down = false;
const calls: { url: string; init: RequestInit }[] = [];
const downloads = () => calls.filter((c) => !c.url.includes("/_generated/"));

beforeEach(() => {
  db.reset();
  cache.clear();
  calls.length = 0;
  down = false;
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    calls.push({ url, init });
    if (down) throw new TypeError("fetch failed");
    const index = /_generated\/index-(\w+)\.json$/.exec(url);
    if (index) return Response.json(url.startsWith(ROOT) ? INDEX[index[1]] : {});
    const body = files[decodeURIComponent(url.slice(ROOT.length))];
    // Sin cabecera de tamaño
    return body ? new Response(new Blob([body]).stream()) : new Response("no", { status: 404 });
  });
  db.results["ImportSource.find"] = [{ source: "XPHB", name: "Player's Handbook", published: "2024-09-17", edition: "2024", kinds: ["class"] }];
});
afterEach(() => vi.unstubAllGlobals());
const status = async (path: string) => {
  const r = await openBrew(path);
  return r.ok ? 200 : r.status;
};

describe("listCollection", () => {
  it("une lo oficial y la comunidad, y pide los índices una vez al día", async () => {
    const { items, communityDown } = await listCollection();
    expect([items.length, communityDown]).toEqual([10, false]);
    expect(items[0]).toEqual({ path: "official:XPHB", name: "Player's Handbook", authors: "", sources: ["XPHB"], edition: "2024", kinds: ["class"], updatedAt: null });
    expect(calls).toHaveLength(8);
    await listCollection();
    expect(calls).toHaveLength(8);
  });

  it("si GitHub no responde quedan los oficiales, y el fallo no se guarda", async () => {
    down = true;
    expect(await listCollection()).toMatchObject({ items: [{ path: "official:XPHB" }], communityDown: true });
    down = false;
    expect((await listCollection()).communityDown).toBe(false);
  });
});

describe("openBrew", () => {
  it("un libro oficial sale de la base de datos, sin ninguna petición", async () => {
    db.results["ImportSource.findOne"] = { source: "XPHB", name: "Player's Handbook", edition: "2024" };
    db.results["ImportBase.find"] = [{ prop: "feat", data: { name: "Alert", source: "XPHB" }, hash: "a" }];
    expect(await openBrew("official:XPHB")).toMatchObject({ ok: true, fileName: "XPHB", hash: expect.any(String), brew: { feat: [{ name: "Alert" }] } });
    expect(calls).toEqual([]);
    db.results["ImportSource.findOne"] = null;
    expect(await status("official:NADA")).toBe(404);
  });

  it("descarga uno de la comunidad, con la dirección codificada", async () => {
    expect(await openBrew(`homebrew:${ODD}`)).toMatchObject({ ok: true, fileName: "Ana & Co; Dotes #1.json", hash: expect.any(String), brew: { feat: [{ name: "Uno" }] } });
    expect(downloads()[0].url).toBe(`${ROOT}feat/Ana%20%26%20Co%3B%20Dotes%20%231.json`);
  });

  it("no descarga nada que no esté en el índice", async () => {
    for (const path of ["homebrew:feat/otro.json", "homebrew:../../otro/x.json", "homebrew:https://malo.org/x.json", "https://malo.org/x.json", `unearthed-arcana:${ODD}`, `otro:${ODD}`, "homebrew:_generated/index-props.json", ""])
      expect(await status(path), path).toBe(404);
    expect(downloads()).toEqual([]);
  });

  it("la petición no sigue redirecciones, tiene tiempo máximo y no lleva ningún dato", async () => {
    await openBrew(`homebrew:${ODD}`);
    for (const { init } of calls) {
      expect(init).toMatchObject({ redirect: "error", credentials: "omit", cache: "no-store", signal: expect.any(AbortSignal) });
      expect(init.headers).toBeUndefined();
      expect(init.body).toBeUndefined();
    }
  });

  it("corta a los 8 MB aunque no se diga el tamaño, y dice si no se puede descargar", async () => {
    expect(await openBrew("homebrew:class/Ana; Vigías.json")).toEqual({ ok: false, status: 413, error: "El archivo no puede pesar más de 8 MB." });
    await listCollection();
    down = true;
    expect(await openBrew(`homebrew:${ODD}`)).toMatchObject({ ok: false, status: 502, error: expect.stringContaining("no responde") });
  });

  it("sin la lista no descarga nada", async () => {
    down = true;
    expect(await status(`homebrew:${ODD}`)).toBe(502);
    expect(downloads()).toEqual([]);
  });
});

describe("loadDependencies", () => {
  const brew = (sources: unknown) => ({ _meta: { dependencies: { monster: sources } } }) as never;

  it("descarga las fuentes de las que depende, cinco como mucho y sin repetir", async () => {
    const deps = await loadDependencies(brew(["d0", "D0", "MM", "D1", "D2", "D3", "D4", "D5", "D6"]));
    expect(deps.map((d) => (d.monster as { name: string }[])[0].name)).toEqual(["M0", "M1", "M2", "M3", "M4"]);
  });

  it("sin dependencias, o si solo son oficiales, no descarga nada", async () => {
    expect(await loadDependencies({})).toEqual([]);
    expect(calls).toEqual([]);
    expect(await loadDependencies(brew(["MM"]))).toEqual([]);
    expect(await loadDependencies(brew("x"))).toEqual([]);
    expect(downloads()).toEqual([]);
  });

  it("todas juntas no pasan de 8 MB, y si fallan se sigue sin ellas", async () => {
    const big = JSON.stringify({ monster: [{ name: "Grande", source: "D0" }], x: Array(400).fill("y".repeat(15_000)) });
    files["monster/Dep 0.json"] = big;
    files["monster/Dep 1.json"] = big;
    expect(await loadDependencies(brew(["D0", "D1", "D2"]))).toHaveLength(2);
    down = true;
    expect(await loadDependencies(brew(["D0"]))).toEqual([]);
  });
});
