// Mecánicas en la forma abreviada de 5etools → acciones y efectos de dnd5e 6.1. Los campos se copian por lista de permitidos.
// Una acción que no se puede convertir entera no se crea: parecería que funciona.
import type { Converted, ItemSource, Rec } from "../types";
import { asList, escapeHtml, isRec, type Ctx } from "./context";
import { formulaProblem } from "./formula";
import { isGenericIcon } from "./icons";

type Leaf = "word" | "text" | "bool" | "num" | "formula";
type Spec = Leaf | [Spec] | { [key: string]: Spec };
export type Mechanics = { activities: Record<string, Rec>; effects: Rec[] };

const WORD = /^[\w-]{0,40}$/;
const MAX_TEXT = 500;

// Copia de `v` lo que describe `spec`; los problemas de las fórmulas van a `problems`
function copy(v: unknown, spec: Spec, ctx: Ctx, problems: string[]): unknown {
  if (Array.isArray(spec)) {
    const list = (Array.isArray(v) ? v : v === undefined ? [] : [v]).map((x) => copy(x, spec[0], ctx, problems)).filter((x) => x !== undefined);
    return list.length ? list : undefined;
  }
  if (typeof spec === "object") {
    if (!isRec(v)) return undefined;
    const out = Object.fromEntries(Object.entries(spec).flatMap(([k, s]) => {
      const x = v[k] === undefined ? undefined : copy(v[k], s, ctx, problems);
      return x === undefined ? [] : [[k, x]];
    }));
    return Object.keys(out).length ? out : undefined;
  }
  if (spec === "bool") return typeof v === "boolean" ? v : undefined;
  if (spec === "num") return typeof v === "number" && Number.isFinite(v) ? v : undefined;
  if (typeof v !== "string" && typeof v !== "number") return undefined;
  const s = String(v);
  if (spec === "word") return WORD.test(s) ? s : undefined;
  if (spec === "text") return s.slice(0, MAX_TEXT);
  const problem = formulaProblem(s, ctx.scales);
  if (problem) problems.push(problem);
  return problem ? undefined : s;
}

const DAMAGE: Spec = {
  number: "num", denomination: "num", bonus: "formula", types: ["word"], custom: { enabled: "bool", formula: "formula" },
  scaling: { mode: "word", number: "num", formula: "formula" },
};
const DC: Spec = { calculation: "word", formula: "formula" };
const COMMON: { [key: string]: Spec } = {
  name: "text",
  activation: { type: "word", value: "num", condition: "text", override: "bool" },
  duration: { value: "formula", units: "word", concentration: "bool", special: "text", override: "bool" },
  range: { value: "formula", units: "word", special: "text", override: "bool" },
  target: {
    template: { type: "word", size: "formula", width: "formula", height: "formula", count: "formula", contiguous: "bool", units: "word" },
    affects: { type: "word", count: "formula", choice: "bool", special: "text" }, prompt: "bool", override: "bool",
  },
  visibility: { identifier: "word", level: { min: "num", max: "num" } },
  uses: { max: "formula", recovery: [{ period: "word", type: "word", formula: "formula" }] },
};
const ACTIVITIES: Record<string, { [key: string]: Spec }> = {
  attack: {
    attack: { ability: "word", bonus: "formula", flat: "bool", critical: { threshold: "num" }, type: { value: "word", classification: "word" } },
    damage: { includeBase: "bool", parts: [DAMAGE] },
  },
  save: { save: { ability: ["word"], dc: DC }, damage: { onSave: "word", parts: [DAMAGE] } },
  damage: { damage: { critical: { allow: "bool", bonus: "formula" }, parts: [DAMAGE] } },
  heal: { healing: DAMAGE },
  utility: { roll: { formula: "formula", name: "text", visible: "bool" } },
  teleport: { teleport: { value: "formula", units: "word", override: "bool" } },
  check: { check: { ability: "word", associated: ["word"], dc: DC } },
};
/** Acciones que todavía no se convierten: el rasgo queda a mano, con este motivo. */
const NOT_YET = new Set(["summon", "enchant", "cast", "transform"]);
const CONSUMES = new Set(["itemUses", "activityUses", "spellSlots", "hitDice", "attribute", "material"]);

function consumption(v: unknown, ctx: Ctx, problems: string[], missing: Set<string>): Rec | undefined {
  if (!isRec(v)) return undefined;
  const targets = asList(v.targets).flatMap((t) => {
    if (!isRec(t) || !CONSUMES.has(String(t.type))) return [];
    let target = "";
    if (isRec(t.target)) {
      const found = isRec(t.target.consumes)
        ? ctx.resources.get(String(t.target.consumes.name).toLowerCase())
        : ctx.keyIds.get(`${String(t.target.prop)}:${String(t.target.uid)}`.toLowerCase());
      if (!found) {
        missing.add("cost");
        return [];
      }
      target = found;
    } else if (t.target !== undefined && /^[\w.-]{0,60}$/.test(String(t.target))) target = String(t.target);
    return [{
      type: t.type, target, value: copy(t.value ?? "1", "formula", ctx, problems) ?? "1",
      scaling: copy(t.scaling, { mode: "word", formula: "formula" }, ctx, problems) ?? {},
    }];
  });
  const scaling = copy(v.scaling, { allowed: "bool", max: "formula" }, ctx, problems);
  return { targets, ...(scaling ? { scaling } : {}), ...(typeof v.spellSlot === "boolean" ? { spellSlot: v.spellSlot } : {}) };
}

const CHANGE_TYPES: Record<string, string> = { ADD: "add", OVERRIDE: "override", UPGRADE: "upgrade", DOWNGRADE: "downgrade", MULTIPLY: "multiply" };
const CHANGE_KEY = /^system\.(?:traits|attributes|bonuses|abilities|skills|damage|attack|scale)\.[\w.-]+$|^system\.properties$|^token\.light\.(?:bright|dim)$/;

// Reglas de dnd5e 6 sobre las tiradas: ventaja, bonificador, mínimo… Su clave es la tirada, no un dato de la ficha
const ROLL_RULE = /^dnd5e\.(?:advantage|bonus|minimum|maximum|damage\.ignore\.(?:resistance|immunity|vulnerability))$/;
const ROLLS: ReadonlySet<string> = new Set(["d20", "attack", "check", "save", "damage", "healing"]);

/** Condiciones de una regla («solo conjuros de hechicero»): `{ k, o, v }`, anidadas en `v`. `null` si no se entienden. */
function conditions(v: unknown, depth = 0): unknown {
  if (["string", "number", "boolean"].includes(typeof v)) return depth && String(v).length <= 80 ? v : null;
  if (depth > 6) return null;
  if (Array.isArray(v)) {
    const list = v.map((x) => conditions(x, depth + 1));
    return list.includes(null) ? null : list;
  }
  if (!isRec(v) || Object.keys(v).some((k) => !["k", "o", "v"].includes(k)) || v.v === undefined) return null;
  const value = conditions(v.v, depth + 1);
  const names = [v.k, v.o].every((x) => x === undefined || /^[\w.]{1,60}$/.test(String(x)));
  return value === null || !names ? null : { ...v, v: value };
}

function validValue(value: unknown, ctx: Ctx): boolean {
  if (typeof value === "number" || typeof value === "boolean") return true;
  return typeof value === "string" && (/^[\w +-]*$/.test(value) || !formulaProblem(value, ctx.scales));
}

function change(v: unknown, ctx: Ctx): Rec | null {
  if (!isRec(v)) return null;
  const key = String(v.key);
  if (ROLL_RULE.test(String(v.mode))) {
    const only = v.conditions === undefined ? undefined : conditions(v.conditions);
    if (!ROLLS.has(key) || !validValue(v.value, ctx) || only === null) return null;
    // dnd5e las guarda como texto
    return { key, type: v.mode, phase: "initial", value: v.value, ...(only ? { conditions: JSON.stringify(only) } : {}) };
  }
  if (v.conditions !== undefined) return null;
  const type = CHANGE_TYPES[String(v.mode)];
  if (!type || !CHANGE_KEY.test(key) || !validValue(v.value, ctx)) return null;
  // dnd5e 6 elige la mejor de varias formas de calcular la CA, en lugar de imponer una
  if (key === "system.attributes.ac.calc") return { key: "system.attributes.ac.calcs", type: "add", phase: "initial", value: v.value };
  return { key, type, phase: "initial", value: v.value };
}

function effectDuration(v: unknown): Rec | undefined {
  if (!isRec(v)) return undefined;
  // 5etools escribe a veces las dos y no cuadran: Rage dura 10 minutos, no 10 asaltos
  if (typeof v.rounds === "number" && typeof v.seconds === "number" && v.rounds * 6 !== v.seconds) return { value: v.seconds, units: "seconds" };
  for (const units of ["rounds", "turns", "seconds"]) if (typeof v[units] === "number") return { value: v[units], units };
  return typeof v.value === "number" && WORD.test(String(v.units)) ? { value: v.value, units: v.units } : undefined;
}

const DEFAULT_ICON = "icons/svg/aura.svg";
const icon = (v: unknown, fallback = DEFAULT_ICON) =>
  (typeof v === "string" && /^(?:icons|systems\/dnd5e)\/[\w/.-]+$/.test(v) && !v.includes("..") ? v : fallback);

export const makeEffect = (ctx: Ctx, name: string, changes: Rec[], extra: Rec = {}): Rec => ({
  _id: ctx.makeId(), name, img: DEFAULT_ICON, type: "base", transfer: true, disabled: false, statuses: [], description: "", system: { changes }, ...extra,
});

/** `owner`: el objeto que los lleva. Un efecto sin nombre o sin icono toma los suyos, como en 5etools. */
export function convertMechanics(source: unknown, ctx: Ctx, owner?: Pick<ItemSource, "name" | "img">): Converted<Mechanics> {
  const ownIcon = isGenericIcon(owner?.img) ? DEFAULT_ICON : icon(owner?.img);
  const missing = new Set<string>();
  const effects: Rec[] = [];
  const effectIds = new Map<string, string>();
  const activities: Record<string, Rec> = {};
  if (!isRec(source)) return { value: { activities, effects }, missing: [] };

  for (const e of asList(source.effects)) {
    // Los encantamientos dependen de su acción, que ya avisa por su cuenta
    if (!isRec(e) || e.type === "enchantment") continue;
    const all = asList(e.changes);
    const changes = all.map((c) => change(c, ctx)).filter((c) => c !== null);
    if (changes.length < all.length) missing.add("effect");
    const statuses = asList(e.statuses).filter((s): s is string => typeof s === "string" && WORD.test(s));
    if (!changes.length && !statuses.length) continue;
    const duration = effectDuration(e.duration);
    const effect = makeEffect(ctx, typeof e.name === "string" && e.name ? e.name.slice(0, MAX_TEXT) : owner?.name ?? "Roll2Go", changes, {
      img: icon(e.img, ownIcon), transfer: e.transfer === true, disabled: e.disabled === true, statuses,
      description: typeof e.description === "string" ? `<p>${escapeHtml(e.description)}</p>` : "", ...(duration ? { duration } : {}),
    });
    effects.push(effect);
    if (typeof e.foundryId === "string") effectIds.set(e.foundryId, String(effect._id));
  }

  for (const a of asList(source.activities)) {
    if (!isRec(a)) continue;
    const type = String(a.type);
    const spec = ACTIVITIES[type];
    if (!spec) {
      missing.add(NOT_YET.has(type) ? type : "activity");
      continue;
    }
    const problems: string[] = [];
    const body = copy(a, { ...COMMON, ...spec }, ctx, problems) as Rec | undefined;
    const costs = consumption(a.consumption, ctx, problems, missing);
    if (problems.length) {
      problems.forEach((p) => missing.add(p));
      continue;
    }
    const linked = asList(a.effects).flatMap((e) => {
      const id = isRec(e) ? effectIds.get(String(e.foundryId)) : undefined;
      return id ? [{ _id: id, ...(copy(e, { level: { min: "num", max: "num" } }, ctx, problems) as Rec | undefined) }] : [];
    });
    const save = body?.save as Rec | undefined;
    if (save?.dc) save.dc = { formula: "", ...(save.dc as Rec) };
    const id = ctx.makeId();
    activities[id] = { ...body, _id: id, type, ...(costs ? { consumption: costs } : {}), ...(linked.length ? { effects: linked } : {}) };
  }
  return { value: { activities, effects }, missing: [...missing] };
}

/** Los usos que da 5etools, si se pueden calcular en la ficha. */
export function bookUses(foundry: unknown, ctx: Ctx): Rec | null {
  const system = isRec(foundry) && isRec(foundry.system) ? foundry.system : {};
  const problems: string[] = [];
  const uses = copy({ max: system["uses.max"], recovery: system["uses.recovery"] }, COMMON.uses, ctx, problems) as Rec | undefined;
  return uses?.max && !problems.length ? uses : null;
}

/**
 * 5etools marca los documentos del compendio cuyas acciones corrige (`ignoreSrd…`): ahí mandan las suyas. Si algo no se puede
 * convertir, no se toca nada: es mejor lo del compendio que medio rasgo.
 */
export function bookMechanics(item: ItemSource, foundry: unknown, ctx: Ctx): void {
  if (!isRec(foundry) || (foundry.ignoreSrdActivities !== true && foundry.ignoreSrdEffects !== true)) return;
  const old = asList(item.effects).filter(isRec);
  const { value, missing } = convertMechanics(foundry, ctx, { name: item.name, img: typeof old[0]?.img === "string" ? old[0].img : item.img });
  if (missing.length) return;
  const added = Object.values(value.activities);
  if (added.length) {
    // El ataque de un arma es de la propia arma: 5etools solo escribe lo que añade
    const own = item.type === "weapon" && !added.some((a) => a.type === "attack") && isRec(item.system.activities)
      ? Object.entries(item.system.activities).filter(([, a]) => isRec(a) && a.type === "attack") : [];
    item.system.activities = { ...Object.fromEntries(own), ...value.activities };
  }
  if (value.effects.length) {
    // Si se quedan las acciones del compendio, apuntan a los efectos por su id
    item.effects = added.length ? value.effects : value.effects.map((e, i) => (old[i]?._id ? { ...e, _id: old[i]._id } : e));
  }
  const uses = bookUses(foundry, ctx);
  if (uses) {
    const had = isRec(item.system.uses) ? item.system.uses : {};
    item.system.uses = { ...had, ...uses, spent: had.spent ?? 0 };
  }
}
