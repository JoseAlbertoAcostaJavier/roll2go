import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { PUSH_SECTIONS } from "@/foundry-module/src/push";
import { SECTIONS } from "@/foundry-module/src/types";

const ROOT = path.resolve(import.meta.dirname, "../../foundry-module");
const read = (file: string) => readFileSync(path.join(ROOT, file), "utf8");
const flat = (o: object, prefix = ""): [string, string][] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [[prefix + k, v] as [string, string]] : flat(v as object, `${prefix}${k}.`)));
const [es, en] = ["es", "en"].map((l) => new Map(flat(JSON.parse(read(`lang/${l}.json`)).ROLL2GO)));
const files = readdirSync(ROOT, { recursive: true, encoding: "utf8" }).filter((f) => /^(?:src|templates)[\\/].*\.(?:ts|hbs)$/.test(f));
const sources = files.map(read).join("\n");

// Las claves que se forman en marcha, con los valores que pueden tomar
const union = (file: string, type: string) => [...new RegExp(`type ${type} = ([^;]+);`).exec(read(file))![1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
const literals = (re: RegExp) => [...sources.matchAll(re)].flatMap((m) => [...m[1].matchAll(/"(\w+)"/g)].map((n) => n[1]));
const dynamic = [
  ...SECTIONS.map((s) => `sections.${s}`),
  ...[...union("src/read/client.ts", "FetchError"), ...union("src/read/validate.ts", "ReadError"), ...union("src/read/link.ts", "LinkError")]
    .filter((e) => e !== "empty").map((e) => `errors.${e}`),
  ...literals(/(?:missing\.(?:push|add)|missing: |reasons: )[([]([^)\]]*)/g).map((r) => `reasons.${r}`),
  ...[...read("src/check.ts").matchAll(/key: "(\w+)"/g)].map((m) => `values.${m[1]}`),
  ...["otherCharacter", "hasClass"].map((b) => `blocked.${b}`), ...["spellsWithoutClass", "activeState", "handMade", "interrupted", "traitsNotTranslated"].map((w) => `warnings.${w}`),
  ...["create", "update", "remove", "keepEdited", "keepMissing", "skipDeleted"].map((c) => `changes.${c}`),
  ...["scale", "formula", "activity", "summon", "enchant", "cast", "transform"].map((r) => `reasons.${r}`),
  ...union("src/automate/cat.ts", "Unavailable").map((u) => `automation.${u}`),
  ...["import", "push", "advanced", "help"].map((x) => `tabs.${x}`),
  ...PUSH_SECTIONS.map((s) => `push.sections.${s}`), "push.tags.equipped", "push.tags.attuned",
  ...union("src/read/client.ts", "PushError").map((e) => `push.errors.${e}`),
  ...["hp", "inspiration", "exhaustion", "coins", "xp", "slot", "slotPact", "hitDice", "use", "prepared", "item", "removed", "added", "condition"].map((w) => `push.what.${w}`),
  ...["blinded", "charmed", "deafened", "frightened", "grappled", "incapacitated", "invisible", "paralyzed", "petrified", "poisoned", "prone",
    "restrained", "stunned", "unconscious"].map((c) => `push.conditions.${c}`), ...["main", "options", "sources"].map((x) => `subtabs.${x}`),
  ...["spanish", "compendiumIcons", "automate", "keepEdited", "usePrepared", "removeMissing", "restoreDeleted"].flatMap((x) => [`options.${x}`, `options.${x}Hint`]),
];
const used = [...sources.matchAll(/ROLL2GO\.([\w.]+)/g), ...sources.matchAll(/\btf?\("([\w.]+)"/g)].map((m) => m[1]);

describe("manifiesto", () => {
  it("recomienda los módulos que aprovecha, sin exigirlos", () => {
    const { relationships } = JSON.parse(read("module.json"));
    expect(relationships.recommends.map((m: { id: string }) => m.id)).toEqual(["cat", "chris-premades", "autoanimations", "dnd5e-animations"]);
    expect(relationships.requires).toBeUndefined();
  });
});

describe("textos del módulo", () => {
  it("español e inglés tienen las mismas claves y los mismos huecos", () => {
    expect([...es.keys()].sort()).toEqual([...en.keys()].sort());
    const gaps = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
    for (const [key, text] of es) expect(gaps(en.get(key)!), key).toEqual(gaps(text));
  });
  it("ninguna clave lleva puntos: FoundryVTT los toma como niveles y, si chocan, no carga ningún texto", () => {
    const names = (o: object): string[] => Object.entries(o).flatMap(([k, v]) => [k, ...(typeof v === "string" ? [] : names(v as object))]);
    for (const l of ["es", "en"]) expect(names(JSON.parse(read(`lang/${l}.json`))).filter((k) => k.includes("."))).toEqual([]);
  });
  it("toda clave usada existe", () => {
    expect(used.length).toBeGreaterThan(40);
    expect([...new Set([...used, ...dynamic])].filter((k) => !es.has(k))).toEqual([]);
  });
  it("no sobra ningún texto", () => {
    const known = new Set([...used, ...dynamic, "errors.restored", "errors.notRestored", "done", "updated"]);
    expect([...es.keys()].filter((k) => !known.has(k))).toEqual([]);
  });
});
