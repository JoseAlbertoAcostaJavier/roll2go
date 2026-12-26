// Formulario de un trasfondo ⇄ `BackgroundData`. La edición del libro decide los campos: los de 2024 dan tres
// características y una dote de origen; los de 2014, ninguna de las dos cosas y un rasgo propio. Módulo puro.
import { SKILL_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { SHEET_TEXT_LIMITS } from "@/lib/rules/dnd2024/sheet/textFields";
import { ABILITIES, type BackgroundData, type ChoiceKind, type Equipment, type Pack, type Ref } from "@/lib/rules/types";
import { defineForm, read, type Before, type Checker } from "./formKit";
import { COINS, NEW_PRICE, priceOf, priceValue, type Price } from "./itemForm";

export const PACK_KINDS = ["item", "coins", "text", "choose"] as const;
/** Una línea del equipo. `text`: el texto libre o, en un objeto importado, con qué nombre se enseña. */
export type PackField = { kind: (typeof PACK_KINDS)[number]; ref: Ref | null; quantity: number; price: Price; text: string; choose: string[] };
export const SUGGESTION_LISTS = ["personality", "ideals", "bonds", "flaws"] as const;
export type BackgroundFields = {
  abilities: string[];
  /** `null`: la elige el jugador. */
  feat: Ref | null;
  skills: string[];
  tools: string[];
  equipment: { packs: PackField[] }[];
  feature: { name: string; text: string };
  suggestions: { text: string; specialty: { name: string; text: string; options: string[] } } & Record<(typeof SUGGESTION_LISTS)[number], string[]>;
};

/** Lo que el jugador puede elegir del catálogo, con la etiqueta de los importados. */
export const CHOICE_KIND_LABELS: Record<ChoiceKind, string> = {
  gaming: "Un juego (a elegir)", instrument: "Un instrumento musical (a elegir)", artisan: "Unas herramientas de artesano (a elegir)",
  simple: "Un arma sencilla (a elegir)", simpleMelee: "Un arma sencilla cuerpo a cuerpo (a elegir)",
  martial: "Un arma marcial (a elegir)", martialMelee: "Un arma marcial cuerpo a cuerpo (a elegir)",
};
export const MAX_EQUIPMENT_OPTIONS = 6;
export const MAX_PACKS = 30;
export const MAX_SUGGESTIONS = 100;
const MAX_LONG_TEXT = 5000;
const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

export const NEW_PACK: PackField = { kind: "item", ref: null, quantity: 1, price: NEW_PRICE, text: "", choose: [] };
const NO_SUGGESTIONS: BackgroundFields["suggestions"] = { text: "", specialty: { name: "", text: "", options: [] }, personality: [], ideals: [], bonds: [], flaws: [] };
const NEW_BACKGROUND: BackgroundFields = {
  abilities: [], feat: null, skills: [], tools: [], equipment: [], feature: { name: "", text: "" }, suggestions: NO_SUGGESTIONS,
};

const readTexts = read.list(read.text);
const readRef = read.nullable(read.obj({ book: read.text, key: read.text }));
const readBackground = read.obj({
  abilities: readTexts, feat: readRef, skills: readTexts, tools: readTexts,
  equipment: read.list(read.obj({
    packs: read.list(read.obj({
      kind: ((v) => PACK_KINDS.find((k) => k === v) ?? "text") as (v: unknown) => PackField["kind"],
      ref: readRef, quantity: read.num, price: read.obj({ amount: read.text, coin: read.text }), text: read.text, choose: readTexts,
    })),
  })),
  feature: read.obj({ name: read.text, text: read.text }),
  suggestions: read.obj({
    text: read.text, specialty: read.obj({ name: read.text, text: read.text, options: readTexts }),
    personality: readTexts, ideals: readTexts, bonds: readTexts, flaws: readTexts,
  }),
});

const packField = (p: Pack): PackField => ({
  kind: p.choose ? "choose" : p.ref ? "item" : p.value !== undefined && !p.displayName ? "coins" : "text",
  ref: p.ref ?? null, quantity: p.quantity ?? 1, price: p.value ? priceOf(p.value) : NEW_PRICE,
  text: p.choose ? "" : (p.displayName ?? ""), choose: p.choose?.kinds ?? [],
});
// Un trasfondo sin equipo se guarda con una opción de cero monedas, que el creador sabe leer
const isEmpty = (e: Equipment) => Object.values(e).every((packs) => packs.length === 1 && Object.keys(packs[0]).length === 1 && packs[0].value === 0);

function backgroundFields(d: BackgroundData | null): BackgroundFields {
  if (!d) return NEW_BACKGROUND;
  return {
    abilities: d.abilities, feat: d.feat, skills: d.skills, tools: d.tools,
    equipment: isEmpty(d.equipment) ? [] : Object.values(d.equipment).map((packs) => ({ packs: packs.map(packField) })),
    feature: d.feature ?? NEW_BACKGROUND.feature,
    suggestions: { ...NO_SUGGESTIONS, ...d.suggestions, specialty: { ...NO_SUGGESTIONS.specialty, ...d.suggestions?.specialty } },
  };
}

type BackgroundBefore = Before<BackgroundFields, BackgroundData>;

function packOf(p: PackField, at: string, c: Checker): Pack {
  const price = () => {
    const value = priceValue(p.price);
    if (!Object.hasOwn(COINS, p.price.coin) || !Number.isInteger(value) || value <= 0) c.add(`${at}.price`, "Escribe una cantidad, como 8 o 0,5.");
    return value;
  };
  switch (p.kind) {
    case "coins": return { value: price() };
    case "choose": {
      if (!p.choose.length) c.add(`${at}.choose`, "Elige una de las opciones.");
      const kinds = c.someOf(`${at}.choose`, p.choose, Object.keys(CHOICE_KIND_LABELS)) as ChoiceKind[];
      const label = kinds.map((k) => CHOICE_KIND_LABELS[k]).join(" o ");
      return { displayName: label, choose: { kinds, label } };
    }
    case "text": return { displayName: c.text(`${at}.text`, p.text, undefined, true), ...(p.price.amount ? { value: price() } : {}) };
    case "item": {
      if (!p.ref?.book || !p.ref.key.startsWith("item:")) c.add(`${at}.ref`, "Elige un objeto.");
      const displayName = c.text(`${at}.text`, p.text);
      return {
        ...(p.ref ? { ref: p.ref } : {}), quantity: c.int(`${at}.quantity`, p.quantity, 1, 999),
        ...(displayName ? { displayName } : {}), ...(p.price.amount ? { value: price() } : {}),
      };
    }
  }
}

function equipmentOf(f: BackgroundFields, c: Checker, before: BackgroundBefore): Equipment {
  // Las líneas que no han cambiado se quedan como estaban, aunque el formulario no lo enseñe todo de ellas
  const kept = new Map(before ? Object.values(before.data.equipment).flat().map((p) => [JSON.stringify(readBackground({ equipment: [{ packs: [packField(p)] }] }).equipment[0].packs[0]), p]) : []);
  const options = f.equipment.map(({ packs }, i) => {
    if (packs.length > MAX_PACKS) c.add(`equipment.${i}.packs`, `Una opción admite como máximo ${MAX_PACKS} elementos.`);
    return packs.map((p, j) => kept.get(JSON.stringify(p)) ?? packOf(p, `equipment.${i}.packs.${j}`, c));
  }).filter((packs) => packs.length);
  if (options.length > MAX_EQUIPMENT_OPTIONS) c.add("equipment", `Como máximo, ${MAX_EQUIPMENT_OPTIONS} opciones.`);
  return options.length ? Object.fromEntries(options.slice(0, LETTERS.length).map((packs, i) => [LETTERS[i], packs])) : { A: [{ value: 0 }] };
}

function suggestionsOf({ suggestions: s }: BackgroundFields, c: Checker, before: BackgroundBefore): Partial<BackgroundData> {
  const was = before?.fields.suggestions;
  const text = c.text("suggestions.text", s.text, MAX_LONG_TEXT);
  const lines = (field: string, values: string[], kept: string[] | undefined, length = 500) => c.texts(`suggestions.${field}`, values, MAX_SUGGESTIONS, length, kept?.filter(Boolean));
  const options = lines("specialty.options", s.specialty.options, was?.specialty.options, SHEET_TEXT_LIMITS.specialty);
  const specialty = {
    name: c.text("suggestions.specialty.name", s.specialty.name, 120, options.length > 0 || !!s.specialty.text.trim()),
    text: c.text("suggestions.specialty.text", s.specialty.text, MAX_LONG_TEXT), options,
  };
  const lists = SUGGESTION_LISTS.map((id) => [id, lines(id, s[id], was?.[id])] as const).filter(([, list]) => list.length);
  const out = { ...(text ? { text } : {}), ...(specialty.name ? { specialty } : {}), ...Object.fromEntries(lists) };
  return Object.keys(out).length ? { suggestions: out } : {};
}

export const backgroundForm = defineForm<"background", BackgroundFields>("background", {
  read: readBackground,
  fields: backgroundFields,
  refs: (f, { edition }) => [
    ...(f.feat && edition === "2024" ? [["feat", f.feat] as [string, Ref]] : []),
    ...f.equipment.flatMap(({ packs }, i) => packs.flatMap((p, j) => (p.kind === "item" && p.ref ? [[`equipment.${i}.packs.${j}.ref`, p.ref] as [string, Ref]] : []))),
  ],
  groups: [
    { uses: ["abilities"], writes: ["abilities"], build: (f, c, before, { edition }) => {
      if (edition === "2014") return { abilities: before?.data.abilities ?? [...ABILITIES] };
      const abilities = ABILITIES.filter((a) => f.abilities.includes(a));
      if (abilities.length !== 3 || f.abilities.length !== 3) c.add("abilities", "Elige tres características.");
      return { abilities };
    } },
    { uses: ["feat"], writes: ["feat"], build: ({ feat }, c, before, { edition }) => {
      if (edition === "2014") return { feat: before?.data.feat ?? null };
      if (feat && (!feat.book || !feat.key.startsWith("feat:"))) c.add("feat", "Elige una dote de origen.");
      return { feat };
    } },
    { uses: ["skills"], writes: ["skills"], build: (f, c, before) => ({ skills: c.someOf("skills", f.skills, Object.keys(SKILL_NAMES), before?.data.skills) }) },
    { uses: ["tools"], writes: ["tools"], build: (f, c, before) => ({ tools: c.texts("tools", f.tools, 20, 80, before?.data.tools.filter(Boolean)) }) },
    { uses: ["equipment"], writes: ["equipment"], build: (f, c, before) => ({ equipment: equipmentOf(f, c, before) }) },
    { uses: ["feature"], writes: ["feature"], build: ({ feature }, c, before, { edition }) => {
      if (edition !== "2014") return { feature: before?.data.feature };
      const text = c.text("feature.text", feature.text, MAX_LONG_TEXT);
      const name = c.text("feature.name", feature.name, 120, !!text);
      return name ? { feature: { name, text } } : {};
    } },
    { uses: ["suggestions"], writes: ["suggestions"], build: suggestionsOf },
  ],
});
