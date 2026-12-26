// Formulario de una criatura ⇄ `MonsterData`. Los datos cortos se guardan como los de 5etools («darkvision 60 ft.»), que es
// lo que traducen las etiquetas del Bestiario. Módulo puro.
import { CHALLENGE_RATINGS, HABITATS, SIZES } from "@/lib/rules/dnd2024/catalog/monsterLabels";
import { CREATURE_TYPES } from "@/lib/rules/dnd2024/optionFilters";
import { CONDITION_NAMES, DAMAGE_TYPE_NAMES, SKILL_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { ABILITIES, type Ability, type MonsterBlock, type MonsterData } from "@/lib/rules/types";
import { defineForm, read, type Before, type Checker } from "./formKit";

export const SPEED_IDS = ["walk", "burrow", "climb", "fly", "swim"] as const;
export const SENSE_IDS = ["darkvision", "blindsight", "tremorsense", "truesight"] as const;
export const MONSTER_SECTIONS = ["traits", "actions", "bonus", "reactions", "legendary"] as const;
const MONSTER_DEFENSES = ["resist", "immune", "vulnerable", "conditionImmune"] as const;
export const MAX_MONSTER_BLOCKS = 60;
export const MAX_BLOCK_TEXT = 5000;

type Bonus = { id: string; /** «+4», como se escribe. */ bonus: string };
export type MonsterFields = {
  size: string[];
  type: string;
  tags: string[];
  /** Código de `ALIGNMENT_CODES` («CE»); vacío si no tiene. */
  alignment: string;
  ac: number;
  acNote: string;
  hp: number;
  hpFormula: string;
  cr: string;
  /** Pies. */
  speed: Record<(typeof SPEED_IDS)[number], number | null>;
  abilities: Record<Ability, number>;
  saves: Bonus[];
  skills: Bonus[];
  /** Pies; `other`, los que se escriben a mano. */
  senses: Record<(typeof SENSE_IDS)[number], number | null> & { other: string[] };
  /** `null`: se calcula. */
  passive: number | null;
  initiative: number | null;
  languages: string[];
  gear: string[];
  environment: string[];
} & Record<(typeof MONSTER_DEFENSES)[number], string[]> & Record<(typeof MONSTER_SECTIONS)[number], MonsterBlock[]>;

/** Alineamientos que se pueden elegir, con los datos de cada uno. */
export const ALIGNMENT_CODES: Record<string, string[]> = Object.fromEntries(
  ["U", "A", "LG", "NG", "CG", "LN", "N", "CN", "LE", "NE", "CE"].map((code) => [code, code.split("")]),
);
export const alignmentCode = (a: string[]) => a.join("");

const each = <K extends string, R>(keys: readonly K[], value: R) => Object.fromEntries(keys.map((k) => [k, value])) as Record<K, R>;
const readBonus = read.list(read.obj({ id: read.text, bonus: read.text }));
const readTexts = read.list(read.text);
const readBlocks = read.list(read.obj({ name: read.text, text: read.text }));
const readFeet = read.nullable(read.num);
const readMonster = read.obj({
  size: readTexts, type: read.text, tags: readTexts, alignment: read.text, ac: read.num, acNote: read.text, hp: read.num, hpFormula: read.text, cr: read.text,
  speed: read.obj(each(SPEED_IDS, readFeet)), abilities: read.obj(each(ABILITIES, read.num)), saves: readBonus, skills: readBonus,
  senses: read.obj({ ...each(SENSE_IDS, readFeet), other: readTexts }), passive: readFeet, initiative: readFeet,
  languages: readTexts, gear: readTexts, environment: readTexts,
  ...each(MONSTER_DEFENSES, readTexts), ...each(MONSTER_SECTIONS, readBlocks),
});

const NEW_MONSTER: MonsterFields = {
  size: ["M"], type: "", tags: [], alignment: "U", ac: 10, acNote: "", hp: 10, hpFormula: "", cr: "1", speed: { ...each(SPEED_IDS, null), walk: 30 },
  abilities: each(ABILITIES, 10), saves: [], skills: [], senses: { ...each(SENSE_IDS, null), other: [] }, passive: null, initiative: null,
  languages: [], gear: [], environment: [], resist: [], immune: [], vulnerable: [], conditionImmune: [],
  traits: [], actions: [], bonus: [], reactions: [], legendary: [],
};

const modOf = (score: number) => Math.floor((score - 10) / 2);
/** «+4», «4» o «−1» → 4, 4, −1; `NaN` si no es un número. */
const parseBonus = (v: string) => (/^[+-]?\d{1,2}$/.test(v.trim().replace("−", "-")) ? Number(v.trim().replace("−", "-")) : NaN);

/** Percepción pasiva que le corresponde: con su bonificador de Percepción si lo tiene. */
export function autoPassive(f: Pick<MonsterFields, "abilities" | "skills">): number {
  const bonus = parseBonus(f.skills.find((s) => s.id === "perception")?.bonus ?? "");
  return 10 + (Number.isNaN(bonus) ? modOf(f.abilities.wis) : bonus);
}
export const autoInitiative = (f: Pick<MonsterFields, "abilities">) => modOf(f.abilities.dex);

const SENSE = new RegExp(`^(${SENSE_IDS.join("|")}) (\\d+) ft\\.$`, "i");
function parseSenses(list: string[]): MonsterFields["senses"] {
  const out: MonsterFields["senses"] = { ...each(SENSE_IDS, null), other: [] };
  for (const s of list) {
    const m = SENSE.exec(s);
    const id = m?.[1].toLowerCase() as (typeof SENSE_IDS)[number] | undefined;
    if (id && out[id] === null) out[id] = Number(m![2]);
    else out.other.push(s);
  }
  return out;
}

function monsterFields(d: MonsterData | null): MonsterFields {
  if (!d) return NEW_MONSTER;
  const rows = (o: Record<string, string> | undefined) => Object.entries(o ?? {}).map(([id, bonus]) => ({ id, bonus }));
  const { size, type, tags, ac, acNote, hp, hpFormula, cr, abilities, languages, environment, resist, immune, vulnerable, conditionImmune, traits, actions, bonus, reactions, legendary } = d;
  const skills = rows(d.skills);
  return {
    size, type, tags, alignment: alignmentCode(d.alignment), ac, acNote, hp, hpFormula, cr, abilities, languages, environment, resist, immune, vulnerable, conditionImmune,
    traits, actions, bonus, reactions, legendary, saves: rows(d.saves), skills, senses: parseSenses(d.senses), gear: d.gear ?? [],
    speed: Object.fromEntries(SPEED_IDS.map((k) => [k, d.speed?.[k] ?? null])) as MonsterFields["speed"],
    passive: d.passive === autoPassive({ abilities, skills }) ? null : d.passive,
    initiative: d.initiative === undefined || d.initiative === autoInitiative({ abilities }) ? null : d.initiative,
  };
}

type MonsterBefore = Before<MonsterFields, MonsterData>;

function bonusesOf(field: "saves" | "skills", f: MonsterFields, c: Checker, before: MonsterBefore, options: readonly string[]): Record<string, string> {
  const was = before?.data[field] ?? {};
  const out: Record<string, string> = {};
  f[field].forEach(({ id, bonus }, i) => {
    if (Object.hasOwn(out, id)) c.add(`${field}.${i}.id`, "Está repetida.");
    else if (!Object.hasOwn(was, id)) c.oneOf(`${field}.${i}.id`, id, options);
    const n = parseBonus(bonus);
    const kept = Object.hasOwn(was, id) && was[id] === bonus;
    if (!kept && Number.isNaN(n)) c.add(`${field}.${i}.bonus`, "Escribe un bonificador, como +4.");
    out[id] = kept ? bonus : `${n < 0 ? "-" : "+"}${Math.abs(n)}`;
  });
  return out;
}

function blocksOf(f: MonsterFields, c: Checker, before: MonsterBefore): Pick<MonsterData, (typeof MONSTER_SECTIONS)[number]> {
  const count = (from: Pick<MonsterFields, (typeof MONSTER_SECTIONS)[number]>) => MONSTER_SECTIONS.reduce((n, s) => n + from[s].length, 0);
  if (count(f) > Math.max(MAX_MONSTER_BLOCKS, before ? count(before.fields) : 0)) c.add("blocks", `Una criatura admite como máximo ${MAX_MONSTER_BLOCKS} rasgos y acciones en total.`);
  return Object.fromEntries(MONSTER_SECTIONS.map((section) => [section, f[section].map((b, i) => {
    if (before?.fields[section].some((o) => o.name === b.name && o.text === b.text)) return b;
    return { name: c.text(`${section}.${i}.name`, b.name, 120, true), text: c.text(`${section}.${i}.text`, b.text, MAX_BLOCK_TEXT) };
  })])) as Pick<MonsterData, (typeof MONSTER_SECTIONS)[number]>;
}

export const monsterForm = defineForm<"monster", MonsterFields>("monster", {
  read: readMonster,
  fields: monsterFields,
  groups: [
    { uses: ["size"], writes: ["size"], build: (f, c, before) => {
      if (!f.size.length) c.add("size", "Elige al menos uno.");
      return { size: c.someOf("size", f.size, Object.keys(SIZES), before?.data.size) };
    } },
    { uses: ["type"], writes: ["type"], build: (f, c) => ({ type: c.oneOf("type", f.type, Object.keys(CREATURE_TYPES)) }) },
    { uses: ["tags"], writes: ["tags"], build: (f, c, before) => ({ tags: c.texts("tags", f.tags, 10, 80, before?.data.tags) }) },
    { uses: ["alignment"], writes: ["alignment"], build: (f, c) => {
      if (f.alignment) c.oneOf("alignment", f.alignment, Object.keys(ALIGNMENT_CODES));
      return { alignment: ALIGNMENT_CODES[f.alignment] ?? [] };
    } },
    { uses: ["ac"], writes: ["ac"], build: (f, c) => ({ ac: c.int("ac", f.ac, 0, 99) }) },
    { uses: ["acNote"], writes: ["acNote"], build: (f, c) => ({ acNote: c.text("acNote", f.acNote) }) },
    { uses: ["hp"], writes: ["hp"], build: (f, c) => ({ hp: c.int("hp", f.hp, 0, 99_999) }) },
    { uses: ["hpFormula"], writes: ["hpFormula"], build: (f, c) => ({ hpFormula: c.text("hpFormula", f.hpFormula) }) },
    { uses: ["cr"], writes: ["cr"], build: (f, c) => ({ cr: f.cr && c.oneOf("cr", f.cr, CHALLENGE_RATINGS) }) },
    { uses: ["speed"], writes: ["speed"], build: (f, c, before) => {
      const speed = { ...before?.data.speed };
      for (const id of SPEED_IDS) {
        const v = f.speed[id];
        if (v === null || Number.isNaN(v)) delete speed[id];
        else speed[id] = c.int(`speed.${id}`, v, 0, 10_000);
      }
      return { speed };
    } },
    { uses: ["abilities"], writes: ["abilities"], build: (f, c, before) => {
      for (const a of ABILITIES) if (f.abilities[a] !== before?.fields.abilities[a]) c.int(`abilities.${a}`, f.abilities[a], 1, 30);
      return { abilities: f.abilities };
    } },
    { uses: ["saves"], writes: ["saves"], build: (f, c, before) => ({ saves: bonusesOf("saves", f, c, before, ABILITIES) }) },
    { uses: ["skills"], writes: ["skills"], build: (f, c, before) => ({ skills: bonusesOf("skills", f, c, before, Object.keys(SKILL_NAMES)) }) },
    { uses: ["senses"], writes: ["senses"], build: ({ senses }, c, before) => ({
      senses: [
        ...SENSE_IDS.flatMap((id) => {
          const v = senses[id];
          return v === null || Number.isNaN(v) || v === 0 ? [] : [`${id} ${c.int(`senses.${id}`, v, 0, 10_000)} ft.`];
        }),
        ...c.texts("senses.other", senses.other, 10, 120, before?.fields.senses.other),
      ],
    }) },
    { uses: ["passive", "abilities", "skills"], writes: ["passive"], build: (f, c) => ({ passive: f.passive === null ? autoPassive(f) : c.int("passive", f.passive, 0, 99) }) },
    { uses: ["initiative", "abilities"], writes: ["initiative"], build: (f, c) => ({ initiative: f.initiative === null ? autoInitiative(f) : c.int("initiative", f.initiative, -20, 50) }) },
    { uses: ["languages"], writes: ["languages"], build: (f, c, before) => ({ languages: c.texts("languages", f.languages, 40, 120, before?.data.languages) }) },
    { uses: ["gear"], writes: ["gear"], build: (f, c, before) => ({ gear: c.texts("gear", f.gear, 40, 120, before?.data.gear) }) },
    { uses: ["environment"], writes: ["environment"], build: (f, c, before) => ({ environment: c.someOf("environment", f.environment, Object.keys(HABITATS), before?.data.environment) }) },
    ...MONSTER_DEFENSES.map((id) => ({
      uses: [id], writes: [id],
      build: (f: MonsterFields, c: Checker, before: MonsterBefore) => ({
        [id]: c.someOf(id, f[id], Object.keys(id === "conditionImmune" ? CONDITION_NAMES : DAMAGE_TYPE_NAMES), before?.data[id]),
      }),
    })),
    { uses: MONSTER_SECTIONS, writes: MONSTER_SECTIONS, build: blocksOf },
  ],
});
