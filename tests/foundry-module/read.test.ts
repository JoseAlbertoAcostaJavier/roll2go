import { describe, expect, it, vi } from "vitest";
import { SECTIONS } from "@/foundry-module/src/types";
import { defaultSections, initialSections, recall, remember } from "@/foundry-module/src/memory";
import { parseLink, type Link } from "@/foundry-module/src/read/link";
import { fetchCharacter, fetchPortrait, pushChanges } from "@/foundry-module/src/read/client";
import { parseFile, validateExport } from "@/foundry-module/src/read/validate";
import { build, wizard } from "../dnd2024/export/sample";

const ID = "6adb02ef2fc06b6407554d06";
const K = "AAAAAAAAAAAAAAAAAAAAAA";
const LINK: Link = { origin: "http://localhost:3000", characterId: ID, key: K };
const json = (x: unknown) => JSON.parse(JSON.stringify(x));

describe("parseLink", () => {
  it.each([
    [`http://localhost:3000/characters/${ID}#foundry=${K}`, LINK],
    [`  https://r2g.es/characters/${ID}?x=1#foundry=${K} `, { origin: "https://r2g.es", characterId: ID, key: K }],
    [`http://localhost:3000/characters/${ID}`, "noKey"],
    [`http://localhost:3000/characters/${ID}#foundry=corta`, "noKey"],
    [`http://localhost:3000/campaigns/${ID}#foundry=${K}`, "format"],
    [`javascript:alert(1)#foundry=${K}`, "format"],
    ["", "empty"], ["hola", "format"],
  ])("%s", (text, expected) => expect(parseLink(text)).toEqual(expected));
});

describe("validateExport", () => {
  const full = () => {
    const s = wizard({ custom: undefined });
    s.inventory.items.push({ id: "a", ref: null, name: "Llave", quantity: 2, equipped: false, notes: "", weight: 1 });
    return json(build(s));
  };
  it("acepta lo que exporta Roll2Go", () => {
    expect(validateExport(full())).toMatchObject({ ok: true });
  });
  it.each<[string, (x: ReturnType<typeof full>) => void, string]>([
    ["sin entradas", (x) => delete x.entries, "entries"],
    ["un nivel que es texto", (x) => (x.classes[0].level = "5"), "classes[0].level"],
    ["PG nulos", (x) => (x.classes[0].hp = [null]), "classes[0].hp[0]"],
    ["una cantidad negativa", (x) => (x.inventory[0].quantity = -1), "inventory[0].quantity"],
    ["una mejora que no existe", (x) => (x.inventory[0].bonus = 7), "inventory[0].bonus"],
    ["un método de conjuro desconocido", (x) => (x.spells[0].method = "gratis"), "spells[0].method"],
    ["un rasgo de especie sin nombre", (x) => (x.entries[0].traits = [{ name: 1, nameEs: null, text: "" }]), "entries[0].traits[0].name"],
    ["reglas desconocidas", (x) => (x.books[0].rules = "2030"), "books[0].rules"],
    ["dos elementos con el mismo id", (x) => (x.spells[1].instanceId = x.spells[0].instanceId), "spells[1].instanceId"],
  ])("%s", (_n, change, path) => {
    const x = full();
    change(x);
    const r = validateExport(x);
    expect(r).toMatchObject({ ok: false, error: "invalid" });
    expect(!r.ok && r.detail).toContain(path);
  });
  it("acepta un archivo de antes, sin rasgos de especie ni reglas", () => {
    const x = full();
    for (const e of x.entries) delete e.traits;
    for (const b of x.books) delete b.rules;
    expect(validateExport(x)).toMatchObject({ ok: true });
  });
  it("la dirección del personaje solo puede ser http o https; si no, se queda vacía", () => {
    const x = full();
    x.character.url = "javascript:alert(1)";
    const r = validateExport(x);
    expect(r.ok && r.data.character.url).toBe("");
    const y = full();
    y.character.url = "https://roll2go.example/characters/1";
    expect(validateExport(y)).toMatchObject({ ok: true, data: { character: { url: "https://roll2go.example/characters/1" } } });
  });
  it("distingue otro archivo, otra versión y otro sistema", () => {
    expect(validateExport({ a: 1 })).toEqual({ ok: false, error: "notRoll2Go" });
    expect(validateExport(null)).toEqual({ ok: false, error: "notRoll2Go" });
    expect(validateExport({ ...full(), formatVersion: 2 })).toEqual({ ok: false, error: "newerFormat" });
    expect(validateExport({ ...full(), system: { id: "pf2" } })).toEqual({ ok: false, error: "otherSystem" });
  });
  it("archivos que no son JSON o demasiado grandes", () => {
    expect(parseFile("hola")).toEqual({ ok: false, error: "notJson" });
    expect(parseFile(" ".repeat(5 * 1024 * 1024 + 1))).toEqual({ ok: false, error: "tooBig" });
    expect(parseFile(JSON.stringify(full())).ok).toBe(true);
  });
});


describe("pushChanges", () => {
  const answer = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }));
  const UPDATE = "U".repeat(43);
  const changes = [{ kind: "inspiration" as const, value: true }];

  it("envía con la clave de actualización en el cuerpo, sin cookies, y devuelve la fecha nueva y las líneas", async () => {
    const doFetch = answer(200, { updatedAt: "2026-12-21T11:00:00.000Z", added: { f1: "l1" } });
    expect(await pushChanges(LINK, UPDATE, "2026-12-21T10:00:00.000Z", changes, doFetch)).toEqual({ ok: true, updatedAt: "2026-12-21T11:00:00.000Z", added: { f1: "l1" } });
    const [url, init] = doFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost:3000/api/v1/foundry/state");
    expect(init).toMatchObject({ method: "POST", credentials: "omit" });
    expect(JSON.parse(String(init.body))).toEqual({ characterId: ID, key: UPDATE, base: "2026-12-21T10:00:00.000Z", changes });
  });
  it.each([[404, "badKey"], [412, "changed"], [429, "tooMany"], [500, "server"]] as const)("%s → %s", async (status, error) => {
    expect(await pushChanges(LINK, UPDATE, "b", changes, answer(status))).toMatchObject({ ok: false, error });
  });
  it("un cambio que no vale: el motivo de Roll2Go", async () => {
    expect(await pushChanges(LINK, UPDATE, "b", changes, answer(400, { error: "Los PG actuales van de 0 a 7." }))).toEqual({ ok: false, error: "rejected", detail: "Los PG actuales van de 0 a 7." });
  });
  it("sin conexión, o una respuesta rara", async () => {
    expect(await pushChanges(LINK, UPDATE, "b", changes, vi.fn(async () => { throw new Error("x"); }))).toEqual({ ok: false, error: "unreachable" });
    expect(await pushChanges(LINK, UPDATE, "b", changes, answer(200, { updatedAt: 5 }))).toEqual({ ok: false, error: "server" });
  });
});

describe("fetchCharacter", () => {
  const answer = (status: number, body: unknown = {}) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

  it("pide con la clave en el cuerpo y sin cookies", async () => {
    const doFetch = answer(200, json(build()));
    expect((await fetchCharacter(LINK, doFetch)).ok).toBe(true);
    const [url, init] = doFetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("http://localhost:3000/api/v1/foundry/character");
    expect(init).toMatchObject({ method: "POST", credentials: "omit", body: JSON.stringify({ characterId: ID, key: K }) });
  });
  it.each([[404, "badLink"], [429, "tooMany"], [500, "server"], [409, "outdated"]])("%i → %s", async (status, error) => {
    expect(await fetchCharacter(LINK, answer(status))).toEqual({ ok: false, error });
  });
  it("sin conexión", async () => {
    expect(await fetchCharacter(LINK, vi.fn(async () => { throw new TypeError("Failed to fetch"); }))).toEqual({ ok: false, error: "unreachable" });
  });
  it("una respuesta que no es de Roll2Go no se acepta", async () => {
    expect(await fetchCharacter(LINK, answer(200, { hola: 1 }))).toEqual({ ok: false, error: "notRoll2Go" });
  });
  it("desde una página segura, una dirección sin cifrar ni se intenta; localhost sí", async () => {
    const doFetch = answer(200, json(build()));
    expect(await fetchCharacter({ ...LINK, origin: "http://10.0.0.2:3000" }, doFetch, "https:")).toEqual({ ok: false, error: "mixedContent" });
    expect(doFetch).not.toHaveBeenCalled();
    expect((await fetchCharacter(LINK, doFetch, "https:")).ok).toBe(true);
  });
  it("retrato: solo imágenes", async () => {
    const image = vi.fn(async () => new Response(new Uint8Array([1]), { headers: { "Content-Type": "image/png" } }));
    expect((await fetchPortrait(LINK, image))?.type).toBe("image/png");
    const html = vi.fn(async () => new Response("<b>", { headers: { "Content-Type": "text/html" } }));
    expect(await fetchPortrait(LINK, html)).toBeNull();
    expect(await fetchPortrait(LINK, answer(404))).toBeNull();
  });
});

describe("memoria del navegador", () => {
  it("casillas por defecto: la primera vez todo menos la imagen; después, sin lo que cambia jugando", () => {
    const first = defaultSections(false);
    expect(first).toHaveLength(SECTIONS.length - 1);
    expect(first).not.toContain("image");
    const again = defaultSections(true);
    for (const s of ["hp", "hitDice", "slots", "uses", "coins", "image"] as const) expect(again).not.toContain(s);
    expect(again).toContain("classes");
  });
  it("en una ficha ya importada, lo que cambia jugando empieza sin marcar aunque se recuerde marcado", () => {
    expect(initialSections(["hp", "classes", "coins"], true)).toEqual(["classes"]);
    expect(initialSections(["hp", "classes"], false)).toEqual(["hp", "classes"]);
    expect(initialSections(undefined, true)).toEqual(defaultSections(true));
  });
  it("la clave de actualización se recuerda aparte del enlace", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    remember("mundo", "a", { link: "x", updateKey: "u" }, store);
    expect(recall("mundo", "a", store)).toEqual({ link: "x", updateKey: "u" });
  });
  it("recuerda por mundo y personaje, y aguanta datos rotos o sin sitio", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    remember("mundo", "a", { link: "x", sections: ["name"] }, store);
    expect(recall("mundo", "a", store)).toEqual({ link: "x", sections: ["name"] });
    expect(recall("otro", "a", store)).toEqual({});
    expect(recall("mundo", "a", { getItem: () => "{roto" })).toEqual({});
    expect(() => remember("mundo", "a", {}, { setItem: () => { throw new Error("lleno"); } })).not.toThrow();
  });
});
