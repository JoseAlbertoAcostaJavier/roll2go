// Formulario de un conjuro ⇄ `SpellData`. Los textos se montan con las mismas funciones que al importar, porque la ficha
// los lee («1 acción», «Concentración, hasta 1 minuto»). Módulo puro.
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { SPELL_AREA_NAMES, spellRangeParts, type SpellAreaShape } from "@/lib/rules/dnd2024/spells/spellArea";
import { DAMAGE_TAGS, SCHOOL_NAMES, spellComponents, spellDuration, spellRange, spellTime } from "@/lib/rules/dnd2024/spells/spellTextClient";
import { ABILITIES, type Ability, type SpellData } from "@/lib/rules/types";
import { defineForm, read, type Before } from "./formKit";

export type SpellFields = {
  level: number;
  school: string;
  ritual: boolean;
  /** `text`: la condición de una reacción o, con la unidad «text», el tiempo escrito a mano. */
  time: { unit: string; amount: number; text: string };
  /** `amount` en pies o en millas; `area.feet`, siempre en pies. */
  range: { kind: string; amount: number; text: string; area: { shape: string; feet: number } | null };
  verbal: boolean;
  somatic: boolean;
  /** `null`: no lleva; vacío: lleva, sin detallar. */
  material: string | null;
  duration: { kind: string; amount: number; unit: string; text: string };
  concentration: boolean;
  attack: boolean;
  save: string;
  damageTypes: string[];
  damage: string;
  healing: string;
  /** Solo trucos: dados desde cada nivel de personaje. */
  scaling: { level: number; dice: string }[];
  higherLevels: string;
  classes: string[];
  /** Etiquetas que no salen de los demás campos. */
  tags: string[];
};

export const SPELL_TIME_UNITS = ["action", "bonus", "reaction", "minute", "hour", "text"] as const;
export const SPELL_RANGE_KINDS = ["self", "touch", "feet", "miles", "sight", "unlimited", "special", "text"] as const;
export const SPELL_DURATION_KINDS = ["instant", "timed", "permanent", "trigger", "special", "text"] as const;
export const SPELL_DURATION_UNITS = ["round", "minute", "hour", "day"] as const;
export const MAX_HIGHER_LEVELS = 5000;

const readSpell = read.obj({
  level: read.num, school: read.text, ritual: read.bool,
  time: read.obj({ unit: read.text, amount: read.num, text: read.text }),
  range: read.obj({ kind: read.text, amount: read.num, text: read.text, area: read.nullable(read.obj({ shape: read.text, feet: read.num })) }),
  verbal: read.bool, somatic: read.bool, material: read.nullable(read.text),
  duration: read.obj({ kind: read.text, amount: read.num, unit: read.text, text: read.text }),
  concentration: read.bool, attack: read.bool, save: read.text, damageTypes: read.list(read.text), damage: read.text, healing: read.text,
  scaling: read.list(read.obj({ level: read.num, dice: read.text })), higherLevels: read.text, classes: read.list(read.text), tags: read.list(read.text),
});

// ---------- texto ⇄ campos ----------

const numbersIn = (text: string) => Number(/\d+/.exec(text)?.[0] ?? 1);

function timeText({ unit, amount, text }: SpellFields["time"]): string {
  if (unit === "text") return text.trim();
  const base = spellTime([{ number: unit === "minute" || unit === "hour" ? amount : 1, unit }]);
  return unit === "reaction" && text.trim() ? `${base}, ${text.trim()}` : base;
}
function parseTime(text: string): SpellFields["time"] {
  for (const unit of ["action", "bonus", "minute", "hour"]) {
    const time = { unit, amount: numbersIn(text), text: "" };
    if (timeText(time) === text) return time;
  }
  const reaction = spellTime([{ number: 1, unit: "reaction" }]);
  if (text === reaction || text.startsWith(`${reaction}, `)) return { unit: "reaction", amount: 1, text: text.slice(reaction.length + 2) };
  return { unit: "text", amount: 1, text };
}

const areaText = (area: { shape: string; feet: number }) =>
  // «Personal (cono de 4,5 metros)» → «(cono de 4,5 metros)»
  spellRange({ type: area.shape, distance: { type: "feet", amount: area.feet } }).slice(spellRange({ type: "point", distance: { type: "self" } }).length + 1);
function rangeText({ kind, amount, text, area }: SpellFields["range"]): string {
  if (kind === "text") return text.trim();
  const base = spellRange(kind === "special" ? { type: "special" } : { type: "point", distance: { type: kind, amount } });
  return area ? `${base} ${areaText(area)}` : base;
}
function parseRange(text: string): SpellFields["range"] {
  const parts = spellRangeParts(text);
  const size = Number(parts.area?.size.replace(/ .*/, "").replace(",", "."));
  const area = parts.area && { shape: parts.area.shape as string, feet: Math.round(size / 0.3) };
  const amount = Number(/\((\d+) (?:pies?|millas?)\)$/.exec(parts.range)?.[1] ?? 0);
  for (const kind of SPELL_RANGE_KINDS) {
    const range = { kind, amount: kind === "feet" || kind === "miles" ? amount : 0, text: "", area };
    if (kind !== "text" && rangeText(range) === text) return range;
  }
  return { kind: "text", amount: 0, text, area: null };
}

const DURATION_TYPES: Record<string, object> = { instant: { type: "instant" }, permanent: { type: "permanent" }, trigger: { type: "permanent", ends: ["trigger"] }, special: { type: "special" } };
function durationText({ kind, amount, unit, text }: SpellFields["duration"], concentration: boolean): string {
  if (kind === "text") return text.trim();
  return spellDuration(kind === "timed" ? { type: "timed", duration: { type: unit, amount }, concentration } : DURATION_TYPES[kind]);
}
function parseDuration(text: string, concentration: boolean): SpellFields["duration"] {
  for (const kind of Object.keys(DURATION_TYPES)) {
    const d = { kind, amount: 1, unit: "minute", text: "" };
    if (durationText(d, concentration) === text) return d;
  }
  for (const unit of SPELL_DURATION_UNITS) {
    const d = { kind: "timed", amount: numbersIn(text), unit, text: "" };
    if (durationText(d, concentration) === text) return d;
  }
  return { kind: "text", amount: 1, unit: "minute", text };
}

// ---------- etiquetas ----------

const DAMAGE_IDS = Object.keys(DAMAGE_TAGS);
const saveTag = (a: string) => `Salvación de ${ABILITY_NAMES[a as Ability]}`;
const ATTACK_TAG = "Ataque de conjuro";

/** Etiquetas que salen de los demás campos, en el orden de las importadas. */
export function spellFieldTags(f: Pick<SpellFields, "damageTypes" | "save" | "attack" | "range" | "healing" | "concentration" | "ritual">): string[] {
  return [
    ...f.damageTypes.flatMap((d) => (DAMAGE_TAGS[d] ? [DAMAGE_TAGS[d]] : [])),
    ...(f.save ? [saveTag(f.save)] : []),
    ...(f.attack ? [ATTACK_TAG] : []),
    ...(f.range.area ? [`Área: ${SPELL_AREA_NAMES[f.range.area.shape as SpellAreaShape]}`] : []),
    ...(f.healing.trim() ? ["Curación"] : []),
    ...(f.concentration ? ["Concentración"] : []),
    ...(f.ritual ? ["Ritual"] : []),
  ];
}

// Se parte de las que había: solo se van las que ya no tocan y las nuevas van al final (la salvación, en el sitio de la que cambia)
function tagsOf(f: SpellFields, free: string[], before: Before<SpellFields, SpellData>): string[] {
  const now = spellFieldTags(f);
  if (!before) return [...new Set([...now, ...free])];
  const was = spellFieldTags(before.fields);
  const gone = [...was.filter((t) => !now.includes(t)), ...before.fields.tags.filter((t) => !free.includes(t))];
  const swap = f.save && before.fields.save && f.save !== before.fields.save ? { from: saveTag(before.fields.save), to: saveTag(f.save) } : null;
  const kept = before.data.tags.flatMap((t) => (swap && t === swap.from ? [swap.to] : gone.includes(t) ? [] : [t]));
  return [...new Set([...kept, ...now.filter((t) => !was.includes(t)), ...free.filter((t) => !before.fields.tags.includes(t))])];
}

// ---------- formulario ----------

const NEW_SPELL: SpellFields = {
  level: 0, school: "", ritual: false, time: { unit: "action", amount: 1, text: "" }, range: { kind: "feet", amount: 60, text: "", area: null },
  verbal: true, somatic: true, material: null, duration: { kind: "instant", amount: 1, unit: "minute", text: "" }, concentration: false,
  attack: false, save: "", damageTypes: [], damage: "", healing: "", scaling: [], higherLevels: "", classes: [], tags: [],
};

function spellFields(d: SpellData | null): SpellFields {
  if (!d) return NEW_SPELL;
  const own: Omit<SpellFields, "tags"> = {
    level: d.level, school: d.school, ritual: d.ritual, time: parseTime(d.time), range: parseRange(d.range),
    verbal: /^V\b/.test(d.components), somatic: /(^|, )S\b/.test(d.components),
    material: /\bM\b/.test(d.components) ? (/\bM \(([\s\S]*)\)/.exec(d.components)?.[1] ?? "") : null,
    duration: parseDuration(d.duration, d.concentration), concentration: d.concentration,
    attack: d.tags.includes(ATTACK_TAG), save: d.tags.map((t) => ABILITIES.find((a) => saveTag(a) === t)).find((a) => a) ?? "",
    damageTypes: DAMAGE_IDS.filter((id) => d.tags.includes(DAMAGE_TAGS[id])),
    damage: d.damage?.dice ?? "", healing: d.healing?.dice ?? "", scaling: d.damage?.scaling ?? [], higherLevels: d.higherLevels ?? "", classes: d.classes,
  };
  const managed = spellFieldTags(own);
  return { ...own, tags: d.tags.filter((t) => !managed.includes(t)) };
}

export const spellForm = defineForm<"spell", SpellFields>("spell", {
  read: readSpell,
  fields: spellFields,
  groups: [
    { uses: ["level"], writes: ["level"], build: (f, c) => ({ level: c.int("level", f.level, 0, 9) }) },
    { uses: ["school"], writes: ["school"], build: (f, c) => ({ school: c.oneOf("school", f.school, Object.keys(SCHOOL_NAMES)) }) },
    { uses: ["ritual"], writes: ["ritual"], build: (f) => ({ ritual: f.ritual }) },
    { uses: ["time"], writes: ["time"], build: ({ time }, c) => {
      c.oneOf("time.unit", time.unit, SPELL_TIME_UNITS);
      if (time.unit === "minute" || time.unit === "hour") c.int("time.amount", time.amount, 1, 999);
      c.text("time.text", time.text, undefined, time.unit === "text");
      return { time: timeText(time) };
    } },
    { uses: ["range"], writes: ["range"], build: ({ range }, c) => {
      c.oneOf("range.kind", range.kind, SPELL_RANGE_KINDS);
      if (range.kind === "feet" || range.kind === "miles") c.int("range.amount", range.amount, 1, 10_000);
      if (range.kind === "text") c.text("range.text", range.text, undefined, true);
      if (range.area) {
        c.oneOf("range.area", range.area.shape, Object.keys(SPELL_AREA_NAMES));
        c.int("range.feet", range.area.feet, 1, 10_000);
      }
      return { range: rangeText(range) };
    } },
    { uses: ["verbal", "somatic", "material"], writes: ["components"], build: (f, c, before) => {
      const text = spellComponents({ v: f.verbal, s: f.somatic, m: f.material === null ? false : c.text("material", f.material) || {} });
      // «R» (regalías) solo lo llevan algunos importados y no tiene campo
      return { components: /(^|, )R$/.test(before?.data.components ?? "") ? [text, "R"].filter(Boolean).join(", ") : text };
    } },
    { uses: ["duration", "concentration"], writes: ["duration", "concentration"], build: ({ duration, concentration }, c) => {
      c.oneOf("duration.kind", duration.kind, SPELL_DURATION_KINDS);
      if (duration.kind === "timed") {
        c.int("duration.amount", duration.amount, 1, 999);
        c.oneOf("duration.unit", duration.unit, SPELL_DURATION_UNITS);
      }
      if (duration.kind === "text") c.text("duration.text", duration.text, undefined, true);
      return { duration: durationText(duration, concentration), concentration };
    } },
    { uses: ["level", "damage", "scaling"], writes: ["damage"], build: (f, c, before) => {
      const scaling = f.level === 0 ? f.scaling : [];
      const kept = before?.fields.scaling.map((s) => s.dice);
      scaling.forEach((s, i) => {
        c.int(`scaling.${i}.level`, s.level, 2, 20);
        c.dice(`scaling.${i}.dice`, s.dice, { required: true, kept });
      });
      if (scaling.length > 10) c.add("scaling", "Como máximo, 10.");
      const dice = c.dice("damage", f.damage, { required: scaling.length > 0, kept: before ? [before.fields.damage] : [] });
      const steps = scaling.map((s) => ({ level: s.level, dice: kept?.includes(s.dice) ? s.dice : s.dice.replace(/\s/g, "") })).sort((a, b) => a.level - b.level);
      return dice ? { damage: { dice, ...(steps.length ? { scaling: steps } : {}) } } : {};
    } },
    { uses: ["healing"], writes: ["healing"], build: (f, c) => {
      const dice = c.dice("healing", f.healing);
      return dice ? { healing: { dice } } : {};
    } },
    { uses: ["higherLevels"], writes: ["higherLevels"], build: (f, c) => ({ higherLevels: c.text("higherLevels", f.higherLevels, MAX_HIGHER_LEVELS) || undefined }) },
    { uses: ["classes"], writes: ["classes"], build: (f, c, before) => ({ classes: c.texts("classes", f.classes, 100, 80, before?.data.classes) }) },
    { uses: ["damageTypes", "save", "attack", "range", "healing", "concentration", "ritual", "tags"], writes: ["tags"], build: (f, c, before) => {
      c.someOf("damageTypes", f.damageTypes, DAMAGE_IDS);
      if (f.save) c.oneOf("save", f.save, ABILITIES);
      return { tags: tagsOf(f, c.texts("tags", f.tags, 40, 80, before?.data.tags), before) };
    } },
  ],
});
