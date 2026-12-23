// Comprobación de lo que llega de Roll2Go. Un archivo lo puede haber escrito cualquiera: antes de usarlo se comprueba la forma de
// todo lo que lee el módulo. `data` y `foundry` se comprueban al convertirlos, campo a campo.
import { FOUNDRY_FORMAT, FOUNDRY_FORMAT_VERSION, type FoundryExport } from "@/lib/shared/foundryExport";

export type ReadError = "notJson" | "tooBig" | "notRoll2Go" | "newerFormat" | "otherSystem" | "invalid";
export type ReadResult = { ok: true; data: FoundryExport } | { ok: false; error: ReadError; detail?: string };

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_LIST = 2000;

type Rec = Record<string, unknown>;
type Check = (v: unknown, path: string, errors: string[]) => void;
const isObj = (v: unknown): v is Rec => typeof v === "object" && v !== null && !Array.isArray(v);

const test = (ok: (v: unknown) => boolean): Check => (v, p, e) => {
  if (!ok(v)) e.push(p);
};
const str = test((v) => typeof v === "string");
const num = test((v) => typeof v === "number" && Number.isFinite(v));
const count = test((v) => Number.isInteger(v) && (v as number) >= 0);
const bool = test((v) => typeof v === "boolean");
const any: Check = () => {};
const oneOf = (...options: unknown[]) => test((v) => options.includes(v));
const or = (value: unknown, c: Check): Check => (v, p, e) => {
  if (v !== value) c(v, p, e);
};
const list = (c: Check): Check => (v, p, e) => {
  if (!Array.isArray(v) || v.length > MAX_LIST) e.push(p);
  else v.forEach((x, i) => c(x, `${p}[${i}]`, e));
};
const map = (c: Check): Check => (v, p, e) => {
  if (!isObj(v)) e.push(p);
  else for (const [k, x] of Object.entries(v)) c(x, `${p}.${k}`, e);
};
/** Las claves terminadas en «?» son opcionales. */
const shape = (fields: Record<string, Check>): Check => (v, p, e) => {
  if (!isObj(v)) {
    e.push(p);
    return;
  }
  for (const [name, c] of Object.entries(fields)) {
    const key = name.replace(/\?$/, "");
    if (v[key] === undefined && name.endsWith("?")) continue;
    c(v[key], p ? `${p}.${key}` : key, e);
  }
};

const abilities = shape({ str: num, dex: num, con: num, int: num, wis: num, cha: num });
const ability = oneOf("str", "dex", "con", "int", "wis", "cha");
const catalog = { kind: str, key: str, bookId: str, identifier: str, name: str, nameEs: or(null, str), srd: bool, "text?": str, data: any };
const entry = shape({
  ...catalog, instanceId: str,
  "from?": shape({ instanceId: or(null, str), level: count }),
  "uses?": list(shape({ key: str, name: str, max: count, used: count, short: (v, p, e) => (typeof v === "number" ? count : oneOf("all", "none"))(v, p, e), "formula?": str })),
  "chosen?": list(shape({ key: str, name: str, entry: or(null, shape(catalog)) })),
  "traits?": list(shape({ name: str, nameEs: or(null, str), text: str, "foundry?": any })),
});
const spell = shape({
  ...catalog, instanceId: str, caster: or(null, str), giver: or(null, str), origin: str, ability: or(null, ability),
  method: oneOf("spell", "pact", "innate", "atwill", "special"), prepared: oneOf("always", "prepared", "unprepared"),
  "uses?": shape({ max: count, used: count, "key?": str }), "canPrepare?": bool,
});
const item = shape({
  instanceId: str, entry: or(null, shape(catalog)), name: str, quantity: count, equipped: bool, attuned: bool, container: or(null, str),
  notes: str, "uses?": shape({ max: count, used: count, kind: oneOf("uses", "charges") }), "weight?": num, "equippable?": bool, "canEquip?": bool,
  "bonus?": oneOf(1, 2, 3),
});
const custom: Check = (v, p, e) => shape({
  instanceId: str, name: str, kind: oneOf("attack", "action", "feature"),
  ...(isObj(v) && v.kind === "attack" ? { range: str, hit: str, damage: str, notes: str } : {}),
  ...(isObj(v) && v.kind === "action" ? { group: oneOf("action", "bonus", "reaction", "other"), details: str } : {}),
  ...(isObj(v) && v.kind === "feature" ? { section: str, source: str, text: str } : {}),
})(v, p, e);
const slots = shape({ levels: map(count), pact: or(null, shape({ count, level: count })) });
const texts = (...names: string[]) => Object.fromEntries(names.map((n) => [n, str]));

const exported = shape({
  exportedAt: str,
  character: shape({
    id: str, name: str, updatedAt: str, url: str, hasPortrait: bool,
    details: shape({
      pronouns: list(str), size: oneOf("S", "M", "L", null), extraNotes: list(shape({ title: str, text: str })),
      ...texts("alignment", "age", "gender", "eyes", "hair", "skin", "height", "weight", "faith", "appearance", "personality", "ideals",
        "bonds", "flaws", "organizations", "allies", "enemies", "notes", "backstory"),
    }),
  }),
  books: list(shape({ id: str, key: str, name: str, license: oneOf("own", "srd", "official"), attribution: str, "rules?": oneOf("2014", "2024") })),
  abilities,
  proficiencies: shape({
    saves: list(ability), skills: map(oneOf(0.5, 1, 2)), armor: list(str), weapons: list(str), tools: list(str),
    languages: list(shape({ key: or(null, str), bookId: or(null, str), name: str })), masteries: list(shape({ key: str, bookId: str })),
  }),
  defenses: list(shape({ kind: oneOf("resist", "immune", "vulnerable", "conditionImmune"), type: or(null, str) })),
  darkvision: num, speed: num,
  classes: list(shape({
    instanceId: str, subclass: or(null, str), level: count, hp: list((v, p, e) => (v === "max" ? undefined : count(v, p, e))),
  })),
  entries: list(entry), spells: list(spell), inventory: list(item), custom: list(custom),
  coins: shape({ cp: count, sp: count, ep: count, gp: count, pp: count }), otherPossessions: str,
  customEffects: list(shape({ instanceId: str, name: str, mod: num, affects: list(str), active: bool })),
  customConditions: list(shape({ instanceId: str, name: str, description: str, active: bool })),
  state: shape({
    xp: count, hp: shape({ current: num, temp: num }), slotsUsed: map(count), hitDiceUsed: map(count), exhaustion: count,
    inspiration: bool, conditions: list(str), activeEffects: list(str),
  }),
  expected: shape({
    level: count, hpMax: num, ac: num, initiative: num, speed: num, abilities, saves: abilities, skills: map(num), spellDc: map(num), slots,
  }),
});

// Cada elemento se marca con su id en FoundryVTT: si se repitiera, una actualización no sabría cuál es cuál
function repeatedIds(x: FoundryExport): string[] {
  const seen = new Set<string>();
  const errors: string[] = [];
  for (const name of ["entries", "spells", "inventory", "custom"] as const) {
    x[name].forEach(({ instanceId }, i) => {
      if (seen.has(instanceId)) errors.push(`${name}[${i}].instanceId`);
      seen.add(instanceId);
    });
  }
  return errors;
}

export function validateExport(value: unknown): ReadResult {
  if (!isObj(value) || value.format !== FOUNDRY_FORMAT || typeof value.formatVersion !== "number") return { ok: false, error: "notRoll2Go" };
  if (value.formatVersion > FOUNDRY_FORMAT_VERSION) return { ok: false, error: "newerFormat" };
  if (!isObj(value.system) || value.system.id !== "dnd-2024") return { ok: false, error: "otherSystem" };
  const errors: string[] = [];
  exported(value, "", errors);
  if (!errors.length) errors.push(...repeatedIds(value as FoundryExport));
  if (errors.length) return { ok: false, error: "invalid", detail: errors.slice(0, 5).join(", ") };
  const data = value as FoundryExport;
  // Se guarda en el personaje y algún día se enseñará como enlace: nada de «javascript:»
  if (!/^https?:\/\//i.test(data.character.url)) data.character.url = "";
  return { ok: true, data };
}

export function parseFile(text: string): ReadResult {
  if (text.length > MAX_BYTES) return { ok: false, error: "tooBig" };
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return { ok: false, error: "notJson" };
  }
  return validateExport(value);
}
