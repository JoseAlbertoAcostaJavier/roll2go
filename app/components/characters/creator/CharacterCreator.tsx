"use client";

import { validProposal } from "@/lib/rules/dnd2024/creation/abilityProposal";
import { APPLY_ABILITIES_EVENT, CURRENT_ABILITIES_EVENT, type CurrentAbilities } from "@/app/components/chat/ChatAbilityProposal";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal, flushSync } from "react-dom";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Check, ChevronDown, ChevronLeft, CircleAlert, FileCheck, Save, ChevronRight, Coins, ListChecks, LoaderCircle, Package, Trash2,
  TriangleAlert, Wand2, X,
} from "lucide-react";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import Bbcode from "@/app/components/ui/Bbcode";
import { useFocusTrap } from "@/app/components/ui/useFocusTrap";
import { field, labelClass, primaryButton, secondaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";
import type { CatalogEntry, EntryOption } from "@/lib/rules/catalog/types";
import {
  ABILITIES, type Ability, type BackgroundData, type ClassData, type Equipment, type FeatData, type FeatureData,
  type LanguageData, type OptionalFeatureData, type Pack, type Ref, type SpeciesData, type SubclassData,
} from "@/lib/rules/types";
import type { AbilityMethod, Dnd2024Sheet } from "@/lib/rules/dnd2024/sheet/sheet";
import { checkBackgroundBonus } from "@/lib/rules/dnd2024/creation/abilities";
import { totalsWithinLimit } from "@/lib/rules/dnd2024/creation/assign";
import { draftWithoutRolls } from "@/lib/rules/dnd2024/creation/drafts";
import { languageTotal, pruneLanguages, prunePicks, choosePacks } from "@/lib/rules/dnd2024/creation/creatorPicks";
import { capSlots, fixedLanguages, languagePool, languageSlots } from "@/lib/rules/dnd2024/creation/languages";
import { bareName, equipmentRefs, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { ABILITY_ABBR, ABILITY_NAMES, sizeName, skillName, toolName } from "@/lib/rules/dnd2024/sheet/labels";
import { crossSourceGranted } from "@/lib/rules/dnd2024/spells/grantedSpells";
import { featNameOfLabel, featSpellPending, featSpellsSource } from "@/lib/rules/dnd2024/spells/featSpells";
import { pendingChoices, withBonusCantrips, type PendingChoice } from "@/lib/rules/dnd2024/levels/pendingChoices";
import { maxSpellLevel, spellListOf } from "@/lib/rules/dnd2024/spells/spellcasting";
import {
  emptySpellPick, featSpellsChoiceOf, featSpellsMissing, parseSpellPick, spellChoiceOf, spellPickMissing, type SpellPick,
} from "@/lib/rules/dnd2024/spells/spellPicks";
import { PRONOUNS, type Pronoun } from "@/lib/rules/dnd2024/creation/names";
import { pendingSpellLists } from "@/lib/rules/catalog/spellRows";
import type { CreationDraft } from "@/lib/rules/dnd2024/creation/recreate";
import { SKILLS_SOURCE } from "@/lib/rules/dnd2024/sheet/upgrade";
import { startingInventory } from "@/lib/rules/dnd2024/sheet/inventory";
import AbilityScores from "./AbilityScores";
import CharacterSummary, { type MissingItem } from "./CharacterSummary";
import CreatorStepper, { StepAnchor, StepBlock, StepSection, focusSection, type CreatorStep } from "./CreatorSteps";
import OptionCards from "./OptionCards";
import { isEdition2024 } from "@/lib/rules/dnd2024/optionFilters";
import ClassFeaturesSection, { choicesFor, refFromKey, unfinished, type ChoiceValues } from "./ClassFeaturesSection";
import EquipmentPicks from "./EquipmentPicks";
import LanguagesSection from "./LanguagesSection";
import NameGeneratorButton from "./NameGeneratorButton";
import RuleSelect from "./RuleSelect";
import BackgroundPicker from "./BackgroundPicker";
import FieldError from "../fields/FieldError";
import ImageFields from "../fields/ImageFields";
import InfoFields from "../fields/InfoFields";
import PronounsField from "../fields/PronounsField";
import SkillPicker from "../fields/SkillPicker";
import FeatSpellsStep from "../levelup/steps/FeatSpellsStep";
import SpellsStep from "../levelup/steps/SpellsStep";
import SpellListsStatus from "../SpellListsStatus";
import useCatalogEntries, { catalogSource } from "../hooks/useCatalogEntries";
import useSpellLists from "../hooks/useSpellLists";
import StatusField from "../fields/StatusField";
import { LIMITS, STATUSES, type Status } from "../fields/constants";
import TextSkeleton from "@/app/components/ui/TextSkeleton";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { defaultPortraitSrc, type PortraitGroup } from "@/lib/shared/defaultPortraits";
import { AssistantContextScope } from "@/app/components/assistant/AssistantProvider";

type Size = "S" | "M" | "L";
type Base = Record<Ability, number | null>;
type Rolls = { values: number[]; token: string; dice?: number[][] };

// Lo que rellena el usuario; se guarda tal cual como borrador (salvo las imágenes)
type FormState = {
  name: string;
  pronouns: Pronoun[];
  status: Status;
  species: Ref | null;
  lineage: Ref | null;
  speciesSkills: string[];
  size: Size | null;
  background: Ref | null;
  bonus: Partial<Record<Ability, number>>;
  bgEquipment: string;
  /** Dote de origen elegida, si el trasfondo (de antes de 2024) no trae la suya. */
  bgFeat: Ref | null;
  /** Subclase, en las clases que la eligen en el nivel 1. */
  subclass: Ref | null;
  /** Objeto elegido en cada paquete con `choose` de la opción de equipo, por índice del paquete (en texto). */
  bgEquipmentPicks: Record<string, Ref>;
  klass: Ref | null;
  /** Elecciones de nivel 1 de la clase (habilidades incluidas), por `source` de `pendingChoices`. */
  classChoices: ChoiceValues;
  classEquipment: string;
  classEquipmentPicks: Record<string, Ref>;
  /** Trucos y conjuros iniciales (o libro del Mago). Los preparados se eligen en la ficha, no al crear. */
  spells: SpellPick;
  /**
   * Conjuros de la dote del trasfondo (Iniciado en la magia…) y de las invocaciones elegidas (Pacto del tomo), con la
   * lista elegida, y su característica de lanzamiento, por `source` de la elección.
   */
  featSpells: Record<string, SpellPick>;
  featAbility: Record<string, Ability>;
  method: AbilityMethod;
  base: Base;
  rolls: Rolls | null;
  alignment: string;
  appearance: string;
  age: string;
  backstory: string;
  /** Texto libre de un borrador antiguo; ya no se edita, pero se conserva. */
  languages: string;
  /** Idiomas elegidos, uno por hueco y en su orden (null = sin elegir). */
  languageChoices: (Ref | null)[];
  notes: string;
  xp: string;
};

type Props = {
  systemId: string;
  campaign: { id: string; name: string } | null;
  chosenBooks: string[];
  species: EntryOption[];
  /** Legados por "libro:clave" de la especie. */
  lineages: Record<string, EntryOption[]>;
  /** Subclases por "libro:clave" de las clases que la eligen en el nivel 1. */
  levelOneSubclasses: Record<string, EntryOption[]>;
  classes: EntryOption[];
  backgrounds: EntryOption[];
  /** Dotes (con `data`), para los estilos de combate. */
  feats: EntryOption[];
  /** Rasgos opcionales (con `data`): invocaciones, metamagia, maniobras… */
  optionalFeatures: EntryOption[];
  /** Armas con propiedad de maestría (con `data`). */
  weapons: EntryOption[];
  /** Idiomas (con `data`: estándar o raro). */
  languages: EntryOption[];
  /** Objetos no mágicos que pueden elegirse en el equipo inicial (con `data`). */
  choiceItems: EntryOption[];
  /**
   * Rehacer la creación de un personaje de nivel 1: se precarga con su creación actual (si no hay borrador propio) y
   * se guarda con `PUT /api/characters/[id]/creation`. Sin campaña, imágenes, estado ni información (no cambian).
   */
  recreate?: { characterId: string; initial: CreationDraft };
  /** Borrador de la cuenta que se sigue (`?draft=`); sin él, el personaje empieza de cero. No al rehacer. */
  serverDraft?: { id: string; data: string; updatedAt: string } | null;
  /** Retratos predefinidos por especie, para elegir uno en lugar de subirlo. No al rehacer (no hay imágenes). */
  portraitCatalog?: PortraitGroup[];
};

const emptyForm = (): FormState => ({
  name: "", pronouns: [], status: "active",
  species: null, lineage: null, speciesSkills: [], size: null,
  background: null, bonus: {}, bgEquipment: "", bgFeat: null, subclass: null, bgEquipmentPicks: {},
  klass: null, classChoices: {}, classEquipment: "", classEquipmentPicks: {}, spells: emptySpellPick(),
  featSpells: {}, featAbility: {},
  method: "pointBuy", base: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 }, rolls: null,
  alignment: "", appearance: "", age: "", backstory: "", languages: "", languageChoices: [], notes: "", xp: "",
});

/** El formulario es idéntico al de partida (los valores por defecto no cuentan como datos del usuario). */
export const isUntouched = (form: FormState, blank: FormState) => JSON.stringify(form) === JSON.stringify(blank);

/** Formulario vacío de una creación nueva, para comparar. */
export const blankForm = emptyForm;

// En la creación aún no conoce ningún conjuro
const NO_SPELLS = { cantrips: [], spells: [] };

// Valor por defecto de una casilla vacía según el método (las fichas de tiradas y predefinidos no tienen)
const defaultBase = (m: AbilityMethod) => (m === "pointBuy" ? 8 : m === "manual" ? 10 : null);

const sameRef = (a: Ref | null, b: Ref | null) => !!a && !!b && a.book === b.book && a.key === b.key;
const findOption = (list: EntryOption[], ref: Ref | null) => (ref ? list.find((o) => sameRef(o.ref, ref)) ?? null : null);
const nameOf = (e: { nameEs: string | null; name: string }) => e.nameEs ?? e.name;
const letters = (eq: Equipment | undefined) => Object.keys(eq ?? {}).sort();
const fmtGold = (copper: number) => `${(copper / 100).toLocaleString("es-ES", { maximumFractionDigits: 2 })} po`;

const STEP_ICON = (name: string) => `/assets/icons/creator-steps/${name}.svg`;

// Los pasos del asistente, para la barra de progreso y los enlaces de "Falta por completar"
const S = {
  identity: "#identidad", species: "#especie", background: "#trasfondo",
  klass: "#clase", spells: "#conjuros", languages: "#idiomas", abilities: "#caracteristicas", info: "#informacion",
} as const;
const stepId = (href: string) => href.slice(1);

// ---------- borrador ----------

const draftKeyOf = (systemId: string, campaignId?: string) => `roll2go:new-character:${systemId}:${campaignId ?? "none"}`;
// Al rehacer, un borrador por personaje (no pisa el de un personaje nuevo)
const recreateDraftKey = (characterId: string) => `roll2go:recreate-character:${characterId}`;
const noSubscribe = () => () => {};

function readDraft(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const strings = (v: unknown) => (Array.isArray(v) ? v.filter((s): s is string => typeof s === "string") : []);

// Recupera el borrador comprobando cada campo; las referencias que ya no están entre las opciones se descartan
export function parseDraft(raw: string | null, props: Props): FormState {
  const form = emptyForm();
  let d: unknown = null;
  try {
    d = raw ? JSON.parse(raw) : null;
  } catch {
    return form;
  }
  if (!isObj(d)) return form;

  for (const k of ["name", "bgEquipment", "classEquipment", "alignment", "appearance", "age", "backstory", "languages", "notes", "xp"] as const)
    if (typeof d[k] === "string") form[k] = d[k] as string;
  if (STATUSES.some((s) => s.id === d.status)) form.status = d.status as Status;
  if (["pointBuy", "roll", "standard", "manual"].includes(d.method as string)) form.method = d.method as AbilityMethod;
  if (isObj(d.base)) {
    const base = d.base;
    if (ABILITIES.every((a) => base[a] === null || typeof base[a] === "number")) form.base = base as Base;
  }
  if (isObj(d.bonus)) {
    for (const a of ABILITIES) if (d.bonus[a] === 1 || d.bonus[a] === 2) form.bonus[a] = d.bonus[a] as number;
  }
  if (isObj(d.rolls) && Array.isArray(d.rolls.values) && d.rolls.values.every((v) => typeof v === "number") && typeof d.rolls.token === "string") {
    const dice = d.rolls.dice;
    const validDice = Array.isArray(dice) && dice.every((x) => Array.isArray(x) && x.every((n) => typeof n === "number"));
    form.rolls = { values: d.rolls.values as number[], token: d.rolls.token, ...(validDice ? { dice: dice as number[][] } : {}) };
  }
  form.pronouns = PRONOUNS.map((p) => p.id).filter((id) => strings(d.pronouns).includes(id));

  const asRef = (v: unknown): Ref | null =>
    isObj(v) && typeof v.book === "string" && typeof v.key === "string" ? { book: v.book, key: v.key } : null;
  form.species = findOption(props.species, asRef(d.species))?.ref ?? null;
  if (form.species)
    form.lineage = findOption(props.lineages[refKey(form.species)] ?? [], asRef(d.lineage))?.ref ?? null;
  form.background = findOption(props.backgrounds, asRef(d.background))?.ref ?? null;
  form.klass = findOption(props.classes, asRef(d.klass))?.ref ?? null;
  form.subclass = form.klass ? (findOption(props.levelOneSubclasses[refKey(form.klass)] ?? [], asRef(d.subclass))?.ref ?? null) : null;
  form.speciesSkills = form.species ? strings(d.speciesSkills) : [];
  form.size = ["S", "M", "L"].includes(d.size as string) && form.species ? (d.size as Size) : null;
  if (form.klass && isObj(d.classChoices))
    for (const [source, v] of Object.entries(d.classChoices)) form.classChoices[source] = strings(v);
  if (form.klass) form.spells = parseSpellPick(d.spells);
  // Conjuros de dotes e invocaciones por fuente (los borradores anteriores guardaban solo los de la dote del trasfondo)
  const bgFeat = (findOption(props.backgrounds, form.background)?.data as BackgroundData | undefined)?.feat ?? form.bgFeat;
  const legacy = bgFeat ? featSpellsSource(bgFeat) : "";
  if (isObj(d.featSpells)) {
    const picks = Array.isArray(d.featSpells.cantrips) ? (legacy ? { [legacy]: d.featSpells } : {}) : d.featSpells;
    for (const [source, v] of Object.entries(picks)) form.featSpells[source] = parseSpellPick(v);
  }
  const abilities = typeof d.featAbility === "string" ? (legacy ? { [legacy]: d.featAbility } : {}) : d.featAbility;
  if (isObj(abilities)) {
    for (const [source, a] of Object.entries(abilities))
      if (ABILITIES.includes(a as Ability)) form.featAbility[source] = a as Ability;
  }
  if (!form.background) form.bgEquipment = "";
  form.bgFeat = form.background ? (findOption(props.feats, asRef(d.bgFeat))?.ref ?? null) : null;
  if (!form.klass) form.classEquipment = "";

  // Objetos elegidos: solo los que siguen en el catálogo y en un paquete con `choose` de la opción elegida
  const readPicks = (v: unknown, equipment: Equipment | undefined, letter: string) => {
    const picks: Record<string, Ref> = {};
    if (isObj(v))
      for (const [i, r] of Object.entries(v)) {
        const ref = findOption(props.choiceItems, asRef(r))?.ref;
        if (ref) picks[i] = ref;
      }
    return prunePicks(picks, equipment, letter);
  };
  form.bgEquipmentPicks = readPicks(d.bgEquipmentPicks, bgData0(props, form), form.bgEquipment);
  const classData0 = (findOption(props.classes, form.klass)?.data as ClassData | undefined)?.equipment;
  form.classEquipmentPicks = readPicks(d.classEquipmentPicks, classData0, form.classEquipment);
  // Idiomas elegidos: los de un borrador antiguo no los tienen
  const typeOf = languageTypeOf(props.languages);
  const levels = classLevelsOf(form.klass);
  const slots = languageSlotsFor(levels, props.languages);
  const given = Array.isArray(d.languageChoices) ? d.languageChoices.slice(0, languageTotal(slots)) : [];
  form.languageChoices = pruneLanguages(
    given.map((r) => findOption(props.languages, asRef(r))?.ref ?? null), slots, fixedLanguages(levels), typeOf,
  );
  return form;
}

const bgData0 = (props: Props, form: FormState) =>
  (findOption(props.backgrounds, form.background)?.data as BackgroundData | undefined)?.equipment;

// Niveles por clase para las reglas de idiomas: la clase inicial, a nivel 1
const classLevelsOf = (klass: Ref | null): Record<string, number> => (klass ? { [bareName(klass.key)]: 1 } : {});

// Huecos de idiomas con lo que se pide recortado a los idiomas que hay para elegir en los libros del personaje
const languageSlotsFor = (levels: Record<string, number>, languages: EntryOption[]) =>
  capSlots(languageSlots(levels), languagePool(languages), fixedLanguages(levels));

// Tipo (estándar o raro) de un idioma del listado, o null si no está
const languageTypeOf = (languages: EntryOption[]) => (ref: Ref) =>
  (findOption(languages, ref)?.data as LanguageData | undefined)?.type ?? null;

// Entrada ligera del listado como entrada completa, para `derive` (solo usa `data` y los nombres)
const asEntry = (o: EntryOption): CatalogEntry => ({
  ...o, description: "", descriptionEs: "", identifier: "", page: null, parent: null, foundry: null,
});

// ---------- piezas de la interfaz ----------

/* Descripción de lo elegido, sin caja con scroll propio (un scroll dentro de la página): se ven las primeras líneas y
   «Leer más» la despliega ahí mismo. Se vuelve a plegar al cambiar de elección. */
/* Descripción de una opción. Sin traducción del manual, en especies y clases se enseña la presentación propia en español
   (es-blurbs.json) y el texto original queda plegado y marcado «EN» (auditoría UI/UX 30-11, CRE-05). */
/** Resumen de las decisiones del creador, con un enlace para volver al paso de cada una. */
function ReviewList({ rows, onGo }: { rows: { label: string; value: string; href: string }[]; onGo: (href: string) => void }) {
  return (
    <section aria-labelledby="review-title" className="mb-8 rounded-xl border border-line bg-surface/40">
      <h3 id="review-title" className="border-b border-line px-4 py-3 font-heading text-base font-bold text-fg">Tus decisiones</h3>
      <dl className="divide-y divide-line">
        {rows.map((r) => (
          <div key={r.label} className="grid grid-cols-[8.5rem_minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-sm max-sm:grid-cols-[minmax(0,1fr)_auto]">
            <dt className="font-semibold text-muted max-sm:col-span-2">{r.label}</dt>
            <dd className="min-w-0 text-fg">{r.value || <span className="text-muted">Sin elegir</span>}</dd>
            <dd>
              <button type="button" onClick={() => onGo(r.href)} className="min-h-9 rounded-md px-2 text-sm font-semibold text-brand-soft hover:bg-panel hover:underline">
                Cambiar<span className="sr-only"> {r.label.toLowerCase()}</span>
              </button>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Description({ entry, kind }: { entry: CatalogEntry | null | undefined; kind?: "species" | "class" }) {
  if (entry === undefined) return <TextSkeleton label="Cargando descripción…" className="mt-4" />;
  const blurb = entry && kind && !entry.descriptionEs ? blurbFor(kind, entry.name) : null;
  if (entry && blurb?.intro) {
    return (
      <div className="mt-4">
        <p className="text-sm leading-relaxed text-muted">{blurb.intro}</p>
        {entry.description && (
          <details className="group mt-3">
            <summary className="inline-flex min-h-8 cursor-pointer list-none items-center gap-2 text-xs font-semibold text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
              Texto completo del manual <UntranslatedTag />
            </summary>
            <ExpandableText key={refKey(entry.ref)} text={entry.description} />
          </details>
        )}
      </div>
    );
  }
  const text = entry ? entry.descriptionEs || entry.description : "";
  if (entry === null || !text) return <p className="mt-4 text-sm text-muted">{entry === null ? "Contenido no disponible." : "Sin descripción."}</p>;
  return <ExpandableText key={refKey(entry.ref)} text={text} />;
}

function ExpandableText({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const [long, setLong] = useState(true);
  // Si el texto cabe entero en las líneas visibles no hace falta el botón
  useEffect(() => {
    const el = box.current;
    if (el) setLong(el.scrollHeight > el.clientHeight + 4);
  }, [text]);
  const id = useId();
  return (
    <div className="mt-4">
      <div
        ref={box}
        id={id}
        className={`relative text-sm leading-relaxed text-muted ${open ? "" : "max-h-32 overflow-hidden"}`}
      >
        <Bbcode source={text} />
        {!open && long && <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-10 bg-linear-to-t from-panel to-transparent" />}
      </div>
      {long && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="mt-1.5 flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline"
        >
          {open ? "Leer menos" : "Leer más"}
          <ChevronDown size={15} aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}

function packText(p: Pack, cache: Record<string, CatalogEntry | null>, pick: EntryOption | null): string {
  const parts: string[] = [];
  if (p.ref || p.displayName) {
    const e = p.ref ? cache[refKey(p.ref)] : null;
    const name = pick ? nameOf(pick) : e ? nameOf(e) : (p.displayName ?? bareName(p.ref!.key));
    parts.push(p.quantity && p.quantity > 1 ? `${p.quantity}× ${name}` : name);
  }
  if (p.value) parts.push(fmtGold(p.value));
  return parts.join(" + ");
}

function EquipmentChoice({
  name, equipment, value, onChange, cache, picks, items,
}: {
  name: string;
  equipment: Equipment | undefined;
  value: string;
  onChange: (letter: string) => void;
  cache: Record<string, CatalogEntry | null>;
  /** Objetos elegidos en la opción marcada, por índice del paquete, y dónde buscar sus nombres. */
  picks: Record<string, Ref>;
  items: EntryOption[];
}) {
  const options = letters(equipment);
  if (options.length === 0) return <p className="text-sm text-muted">Sin equipo inicial.</p>;
  return (
    <div role="radiogroup" aria-label="Equipo inicial" className="grid gap-3 sm:grid-cols-2">
      {options.map((l, li) => {
        const selected = value === l;
        // Objetos como etiquetas y el oro aparte: así se comparan las opciones de un vistazo
        const packs = equipment![l];
        const things = packs.flatMap((p, i) => {
          if (!p.ref && !p.displayName) return [];
          const text = packText({ ...p, value: undefined }, cache, selected && p.choose ? findOption(items, picks[String(i)] ?? null) : null);
          return text ? [{ text, choose: !!p.choose && !(selected && picks[String(i)]) }] : [];
        });
        const gold = packs.reduce((s, p) => s + (p.value ?? 0), 0);
        return (
          <label
            key={l}
            className={`relative flex cursor-pointer flex-col gap-3 rounded-xl border p-4 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
              selected ? "border-brand bg-brand/10" : "border-line bg-surface/30 hover:border-line-strong hover:bg-surface/60"
            }`}
          >
            <input id={li === 0 ? name : undefined} type="radio" name={name} value={l} checked={selected} onChange={() => onChange(l)} className="sr-only" />
            <span className="flex items-center justify-between gap-2">
              <span className="font-heading font-extrabold text-fg">Opción {l}</span>
              {selected ? (
                <span className="flex animate-pop items-center gap-1 text-xs font-bold text-fg">
                  <span className="flex size-5 items-center justify-center rounded-full bg-brand text-white"><Check size={12} strokeWidth={3} aria-hidden="true" /></span>
                  Elegida
                </span>
              ) : <span aria-hidden="true" className="size-5 rounded-full border-2 border-line-strong" />}
            </span>
            {things.length > 0 && (
              <ul className="flex flex-wrap gap-1.5" aria-label={`Objetos de la opción ${l}`}>
                {things.map((t, i) => (
                  <li key={i} className={`rounded-md border px-2 py-0.5 text-xs font-medium ${t.choose ? "border-dashed border-line-strong text-muted" : "border-line bg-panel text-fg"}`}>
                    {t.text}
                  </li>
                ))}
              </ul>
            )}
            {gold > 0 && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-muted">
                <Coins size={14} aria-hidden="true" /> {things.length > 0 ? `Y ${fmtGold(gold)}` : fmtGold(gold)}
              </span>
            )}
          </label>
        );
      })}
    </div>
  );
}

// ---------- componente ----------

/* Asistente de creación de personajes de D&D 2024. Se monta en el navegador para poder recuperar el borrador
   de localStorage antes del primer pintado del formulario. */
export default function CharacterCreator(props: Props) {
  const draftKey = props.recreate
    ? recreateDraftKey(props.recreate.characterId)
    : draftKeyOf(props.systemId, props.campaign?.id);
  const draft = useSyncExternalStore(noSubscribe, () => readDraft(draftKey), () => undefined);
  if (draft === undefined)
    return (
      <p className="flex items-center gap-2 text-muted">
        <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Cargando…
      </p>
    );
  // Al rehacer, el borrador del navegador o la creación actual; un personaje nuevo, el borrador de la cuenta que se
  // sigue o, sin él, de cero
  const start = props.recreate ? (draft ?? JSON.stringify(props.recreate.initial)) : (props.serverDraft?.data ?? null);
  return <CreatorForm key={props.recreate ? draftKey : (props.serverDraft?.id ?? "nuevo")} {...props} draftKey={draftKey} draft={start} />;
}

function CreatorForm(props: Props & { draftKey: string; draft: string | null }) {
  const { campaign, draftKey, recreate } = props;
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => parseDraft(props.draft, props));
  // Borrador de la cuenta: su id (tras guardarlo la primera vez) y el formulario tal como se guardó, para saber si hay
  // cambios sin guardar
  const [draftId, setDraftId] = useState<string | null>(props.serverDraft?.id ?? null);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(form));
  const [draftState, setDraftState] = useState<{ status: "idle" | "saving" | "saved" | "error"; message?: string }>({ status: "idle" });
  // Dirección a la que se quería ir con cambios sin guardar (abre el aviso)
  const [leaveTo, setLeaveTo] = useState<string | null>(null);
  const [portrait, setPortrait] = useState<File | null>(null);
  const [image, setImage] = useState<File | null>(null);
  // Vista previa del retrato elegido, para la ficha lateral (se libera al cambiarlo o al salir)
  const portraitUrl = useMemo(() => (portrait ? URL.createObjectURL(portrait) : null), [portrait]);
  useEffect(() => () => {
    if (portraitUrl) URL.revokeObjectURL(portraitUrl);
  }, [portraitUrl]);
  // Retrato elegido del catálogo en lugar de subir uno (excluye a `portrait`)
  const [presetPortrait, setPresetPortrait] = useState<string | null>(null);
  // Ilustración del catálogo: al elegir un retrato de él se pone también como ilustración
  const [presetImage, setPresetImage] = useState<string | null>(null);
  const shownPortrait = portraitUrl ?? (presetPortrait ? defaultPortraitSrc(presetPortrait) : null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const [loading, setLoading] = useState(false);
  const [scrollTick, setScrollTick] = useState(0);
  // Al rehacer, el primer envío pide confirmar que se reinicia el inventario
  const [confirming, setConfirming] = useState(false);
  // Paso en el que se pulsó Siguiente con algo obligatorio sin hacer: muestra qué falta junto a cada campo
  const [blockedStep, setBlockedStep] = useState<string | null>(null);

  // Tras crear con éxito, el borrador ya no se vuelve a escribir
  const submitted = useRef(false);

  // Paso visible (al recargar se sigue en el de la dirección) y pasos vistos; con un borrador o al rehacer, todos
  const formRef = useRef<HTMLFormElement>(null);
  const [activeStep, setActiveStep] = useState(() => window.location.hash.slice(1));
  const [seenSteps, setSeenSteps] = useState<Set<string> | null>(() => (props.draft ? null : new Set([window.location.hash.slice(1)])));
  // Si cambia el `#paso` de la dirección sin recargar (atrás o adelante, un enlace a un paso concreto), se muestra ese paso
  useEffect(() => {
    const onHash = () => setActiveStep(window.location.hash.slice(1));
    window.addEventListener("hashchange", onHash);
    window.addEventListener("popstate", onHash);
    return () => {
      window.removeEventListener("hashchange", onHash);
      window.removeEventListener("popstate", onHash);
    };
  }, []);

  // Estado de partida del formulario: el vacío, o la creación actual al rehacer
  const [blank] = useState<FormState>(() => (recreate ? parseDraft(JSON.stringify(recreate.initial), props) : emptyForm()));

  // Borrador: se guarda en cada cambio (si el navegador no deja, se sigue sin borrador).
  // Un formulario igual al de partida no deja borrador: se quita la clave. El formulario ya viene del borrador
  // recuperado, así que nunca se borra uno con datos antes de leerlo. Un borrador cuyas referencias se hayan
  // descartado todas puede quedar en blanco al leerlo y entonces también se quita.
  // (solo al rehacer: un personaje nuevo se guarda en la cuenta con «Guardar borrador»)
  useEffect(() => {
    if (submitted.current || !recreate) return;
    try {
      if (isUntouched(form, blank)) localStorage.removeItem(draftKey);
      else localStorage.setItem(draftKey, JSON.stringify(form));
    } catch {
      // almacenamiento no disponible
    }
  }, [form, blank, draftKey, recreate]);

  // Tras un envío con errores, se lleva la vista al primero
  useEffect(() => {
    if (scrollTick === 0) return;
    // (los pasos ocultos también tienen sus errores en la página: se busca el primero que se vea)
    const visible = [...document.querySelectorAll<HTMLElement>("[data-field-error]")].find((el) => el.offsetParent !== null);
    visible?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [scrollTick]);

  /* Reparto de características propuesto por el Asistente de Rol y confirmado en el chat: solo cambia el formulario (el
     servidor valida el reparto al guardar, como cualquier otro). Rehacer la creación no lo acepta. */
  useEffect(() => {
    if (recreate) return;
    const onApply = (e: Event) => {
      const p = (e as CustomEvent<unknown>).detail;
      if (!validProposal(p)) return;
      e.preventDefault();
      update({ method: p.method, base: { ...p.base } }, "abilityMethod", "baseAbilities");
    };
    window.addEventListener(APPLY_ABILITIES_EVENT, onApply);
    return () => window.removeEventListener(APPLY_ABILITIES_EVENT, onApply);
  }, [recreate]);
  // La vista previa de esa propuesta pregunta los valores actuales (para enseñar qué cambia)
  useEffect(() => {
    if (recreate) return;
    const onAsk = (e: Event) => {
      const detail = (e as CustomEvent<CurrentAbilities>).detail;
      detail.method = form.method;
      detail.base = { ...form.base };
    };
    window.addEventListener(CURRENT_ABILITIES_EVENT, onAsk);
    return () => window.removeEventListener(CURRENT_ABILITIES_EVENT, onAsk);
  }, [recreate, form.method, form.base]);

  // Cambia campos y borra los errores del servidor que ya no aplican
  function update(patch: Partial<FormState>, ...errorKeys: string[]) {
    setForm((f) => ({ ...f, ...patch }));
    if (errorKeys.length)
      setErrors((e) => {
        if (!errorKeys.some((k) => e[k])) return e;
        const next = { ...e };
        for (const k of errorKeys) delete next[k];
        return next;
      });
  }

  // ---- opciones elegidas ----
  const speciesOpt = findOption(props.species, form.species);
  const speciesData = speciesOpt?.data as SpeciesData | undefined;
  const lineageOptions = useMemo(
    () => (form.species ? (props.lineages[refKey(form.species)] ?? []) : []),
    [form.species, props.lineages],
  );
  const bgOpt = findOption(props.backgrounds, form.background);
  const bgData = bgOpt?.data as BackgroundData | undefined;
  const bgFeatRef = bgData?.feat ?? form.bgFeat;
  const originFeats = useMemo(() => props.feats.filter((f) => (f.data as FeatData | null)?.category === "origin"), [props.feats]);
  const classOpt = findOption(props.classes, form.klass);
  const classData = classOpt?.data as ClassData | undefined;
  const hasLineages = !!speciesData?.hasLineages && lineageOptions.length > 0;

  // Habilidades que ya dan otras fuentes: no se pueden volver a elegir
  const { classLocked, speciesLocked } = useMemo(() => {
    const fixed: Record<string, string> = {};
    for (const s of speciesData?.skills.fixed ?? []) fixed[s] = "especie";
    for (const s of bgData?.skills ?? []) fixed[s] = "trasfondo";
    const forClass: Record<string, string> = { ...fixed };
    for (const s of form.speciesSkills.filter(Boolean)) forClass[s] ??= "especie";
    // La clase se elige antes que la especie: sus habilidades tampoco se ofrecen en la especie
    const forSpecies: Record<string, string> = { ...fixed };
    for (const s of (form.classChoices[SKILLS_SOURCE] ?? []).filter(Boolean)) forSpecies[s] ??= "clase";
    return { fixedLocked: fixed, classLocked: forClass, speciesLocked: forSpecies };
  }, [speciesData, bgData, form.speciesSkills, form.classChoices]);
  const lockedHint = (locked: Record<string, string>) =>
    Object.entries(locked).map(([s, from]) => `${skillName(s)} (${from})`).join(", ");

  // ---- entradas que se piden al servidor ----
  const [cacheRefs, setCacheRefs] = useState<Ref[]>([]);
  const cache = useCatalogEntries(cacheRefs, catalogSource(recreate, campaign?.id ?? null));
  const equipmentNeeded = useMemo(
    () =>
      equipmentRefs(
        [...Object.values(classData?.equipment ?? {}), ...Object.values(bgData?.equipment ?? {})],
        (k) => cache[k],
      ),
    [classData, bgData, cache],
  );
  // Rasgos de nivel 1 de la clase, sus opciones (Orden divina…) y lo elegido de las listas (para la descripción)
  const subclassOptions = form.klass ? (props.levelOneSubclasses[refKey(form.klass)] ?? []) : [];
  const subclassData = form.subclass ? (cache[refKey(form.subclass)]?.data as SubclassData | undefined) : undefined;
  const featureRefs = useMemo(() => {
    const features = [...(classData?.features ?? []), ...(subclassData?.features ?? [])].filter((f) => f.level === 1).map((f) => f.ref);
    const options = features.flatMap((r) => (cache[refKey(r)]?.data as FeatureData | undefined)?.options ?? []);
    const picked = Object.values(form.classChoices).flat()
      .filter((k) => /^[^:]+:(feat|optionalFeature):/.test(k))
      .map(refFromKey);
    return [...features, ...options, ...picked];
  }, [classData, subclassData, cache, form.classChoices]);
  const wanted = useMemo(() => {
    const list: Ref[] = [];
    for (const r of [form.species, form.lineage, form.background, form.klass, form.subclass, bgFeatRef]) if (r) list.push(r);
    return [...list, ...equipmentNeeded, ...featureRefs];
  }, [form.species, form.lineage, form.background, form.klass, form.subclass, bgFeatRef, equipmentNeeded, featureRefs]);
  // Solo cambia la lista (y se piden entradas) cuando aparece alguna referencia nueva
  const wantedKey = wanted.map(refKey).sort().join("\n");
  const [lastKey, setLastKey] = useState("");
  if (wantedKey !== lastKey) {
    setLastKey(wantedKey);
    setCacheRefs(wanted);
  }

  const equipmentLoading = equipmentNeeded.some((r) => cache[refKey(r)] === undefined);

  // Entradas para `derive`: las del listado (con `data`) y las cargadas
  const entries = useMemo(() => {
    const map = new Map<string, CatalogEntry>();
    for (const o of [...props.species, ...Object.values(props.lineages).flat(), ...props.classes, ...props.backgrounds])
      map.set(refKey(o.ref), asEntry(o));
    for (const [k, e] of Object.entries(cache)) if (e) map.set(k, e);
    return map;
  }, [props.species, props.lineages, props.classes, props.backgrounds, cache]);

  // Elecciones de nivel 1 de la clase (las mismas que exige el servidor); las de los rasgos aparecen al cargarlos.
  // La de conjuros va en su propia sección
  // (con el truco de más de la opción de rasgo elegida: Taumaturgo, Mago del Druida)
  const allPending = useMemo(() => {
    const base = form.klass ? pendingChoices({ levels: [] }, form.klass, 1, entries, form.subclass ? { subclass: form.subclass } : {}) : [];
    const options = base.filter((p) => p.type === "featureOption")
      .flatMap((p) => (form.classChoices[p.source] ?? []).filter(Boolean).map((k) => refFromKey(k).key));
    return withBonusCantrips(base, options);
  }, [form.klass, form.subclass, form.classChoices, entries]);
  const pending = useMemo(() => allPending.filter((p) => p.type !== "spells"), [allPending]);
  const spellPending = allPending.find((p) => p.type === "spells") ?? null;

  // Lanzamiento de la clase de nivel 1: lista y nivel máximo
  const casting = useMemo(() => {
    if (!classData?.spellcasting || !form.klass) return null;
    const { mode, progression } = classData.spellcasting;
    return {
      name: classOpt ? nameOf(classOpt) : "",
      mode,
      listId: spellPending?.spells?.list ?? spellListOf(form.klass, entries.get(refKey(form.klass))?.identifier),
      maxLevel: maxSpellLevel(progression, 1),
    };
  }, [classData, classOpt, form.klass, spellPending, entries]);
  const spellsMissing = spellPending ? spellPickMissing(spellPending, form.spells) : null;
  // Conjuros de la dote del trasfondo (Acólito → Iniciado en la magia) y de las invocaciones elegidas (Pacto del tomo)
  const bgFeat = bgFeatRef ? entries.get(refKey(bgFeatRef)) : undefined;
  const bgFeatPending = useMemo(() => (bgFeat
    ? featSpellPending([{ ref: bgFeat.ref, name: nameOf(bgFeat), data: bgFeat.data as FeatData | null }], (l) => l <= 1)[0] ?? null
    : null), [bgFeat]);
  const invocationPending = useMemo(() => featSpellPending(
    pending.filter((p) => p.type === "optionalFeature")
      .flatMap((p) => (form.classChoices[p.source] ?? []).filter(Boolean))
      .flatMap((k) => {
        const o = props.optionalFeatures.find((x) => refKey(x.ref) === k);
        return o ? [{ ref: o.ref, name: nameOf(o), data: o.data as OptionalFeatureData | null }] : [];
      }),
    (l) => l <= 1,
  ), [pending, form.classChoices, props.optionalFeatures]);
  const featPendings = [...(bgFeatPending ? [bgFeatPending] : []), ...invocationPending];
  // Listas de conjuros, bajo demanda: la de la clase elegida y las de las dotes e invocaciones (al rehacer, de los libros
  // del personaje)
  const { spells, status: spellStatus, retry: retrySpells } = useSpellLists(
    recreate ? { characterId: recreate.characterId } : { systemId: props.systemId, books: props.chosenBooks, campaignId: campaign?.id ?? null },
    [...(casting ? [casting.listId] : []), ...featPendings.flatMap(pendingSpellLists)],
  );
  const featSpellsLeft = (p: PendingChoice) =>
    featSpellsMissing(p, form.featSpells[p.source], form.featAbility[p.source] ?? "");
  // Conjuros de nivel 1 que ya da otra cosa (especie, legado, dote del trasfondo, clase): no se eligen
  const baseGranted = useMemo(() => [form.species, form.lineage, bgFeatRef, form.klass].flatMap((r) => {
    const data = r ? (entries.get(refKey(r))?.data as { spells?: { level: number; ref: Ref }[] } | undefined) : undefined;
    return (data?.spells ?? []).filter((g) => g.level <= 1).map((g) => refKey(g.ref));
  }), [form.species, form.lineage, form.klass, bgFeatRef, entries]);
  // Y lo que se elige en otra fuente (la clase o una dote): un mismo conjuro no se elige en dos sitios
  const pickSources = [
    { source: "class", label: "la clase", keys: [...form.spells.cantrips, ...form.spells.spells, ...(form.spells.free ?? [])] },
    ...featPendings.map((p) => {
      const v = form.featSpells[p.source];
      return { source: p.source, label: featNameOfLabel(p.label), keys: v ? [...v.cantrips, ...v.spells, v.replace.in].filter(Boolean) : [] };
    }),
  ];
  const grantedFor = (source: string) => crossSourceGranted(baseGranted, pickSources, source);

  // ---- idiomas ----
  const levels = classLevelsOf(form.klass);
  const slots = languageSlotsFor(levels, props.languages);
  const fixed = fixedLanguages(levels);
  const typeOf = languageTypeOf(props.languages);

  // ---- hoja ----
  const filledBase = (): Record<Ability, number | null> => {
    const def = defaultBase(form.method);
    return Object.fromEntries(ABILITIES.map((a) => [a, form.base[a] ?? def])) as Base;
  };

  // Equipo elegido hasta ahora (clase y trasfondo), con los paquetes desplegados como en la ficha: lo enseña el resumen (CRE-07)
  const equipmentNames = useMemo(
    () =>
      startingInventory(
        [
          { pack: classData?.equipment?.[form.classEquipment] ?? [], picks: form.classEquipmentPicks },
          { pack: bgData?.equipment?.[form.bgEquipment] ?? [], picks: form.bgEquipmentPicks },
        ],
        entries,
        () => "",
      ).items.map((i) => (i.quantity > 1 ? `${i.name} ×${i.quantity}` : i.name)),
    [classData, bgData, form.classEquipment, form.classEquipmentPicks, form.bgEquipment, form.bgEquipmentPicks, entries],
  );

  const previewSheet = useMemo((): Dnd2024Sheet => {
    const none = { ref: { book: "", key: "" }, name: "" };
    const def = defaultBase(form.method) ?? 10;
    return {
      version: 1,
      species: form.species ? { ref: form.species, name: "" } : none,
      lineage: form.lineage ? { ref: form.lineage, name: "" } : null,
      background: {
        ...(form.background ? { ref: form.background, name: "" } : none),
        abilities: form.bonus as Partial<Record<Ability, 1 | 2>>,
        equipment: equipmentLoading ? "" : form.bgEquipment,
      },
      classes: form.klass
        ? [{
          ref: form.klass, name: "", level: 1, subclass: form.subclass ? { ref: form.subclass, name: "" } : null,
          skills: (form.classChoices[SKILLS_SOURCE] ?? []).filter(Boolean),
          equipment: equipmentLoading ? "" : form.classEquipment,
        }]
        : [],
      abilityMethod: form.method,
      baseAbilities: Object.fromEntries(ABILITIES.map((a) => [a, form.base[a] ?? def])) as Record<Ability, number>,
      rolls: null,
      speciesChoices: { skills: form.speciesSkills, size: form.size },
      alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
      hp: { max: null, current: null, temp: 0 },
    };
  }, [form, equipmentLoading]);

  const abilitiesValid = totalsWithinLimit(form.base, form.bonus);

  // Aviso de habilidades de clase que ha quitado un trasfondo o una especie (ver noticeRemoved)
  const [skillNotice, setSkillNotice] = useState<{ skills: string[]; from: string } | null>(null);

  // ---- falta por completar ----
  const missing: MissingItem[] = [];
  if (!form.name.trim()) missing.push({ label: "Nombre", href: S.identity, errorKey: "name", message: "Ponle un nombre para continuar." });
  if (!form.species) missing.push({ label: "Especie", href: S.species, focusId: "species", errorKey: "species", message: "Elige una especie para continuar." });
  if (hasLineages && !form.lineage) missing.push({ label: "Legado", href: S.species, focusId: "lineage", errorKey: "lineage", message: "Elige un legado para continuar." });
  if (speciesData?.skills.choose && form.speciesSkills.filter(Boolean).length !== speciesData.skills.choose.count)
    missing.push({ label: "Habilidades de especie", href: S.species, focusId: "species-skills", errorKey: "speciesChoices.skills", message: "Elige las habilidades que faltan." });
  if (speciesData && speciesData.size.length > 1 && !form.size) missing.push({ label: "Tamaño", href: S.species, focusId: "size", errorKey: "speciesChoices.size", message: "Elige un tamaño." });
  if (!form.klass) missing.push({ label: "Clase", href: S.klass, focusId: "class", errorKey: "classes", message: "Elige una clase para continuar." });
  if (!form.background) missing.push({ label: "Trasfondo", href: S.background, errorKey: "background", message: "Elige un trasfondo para continuar." });
  else if (!form.bgEquipment && letters(bgData?.equipment).length) missing.push({ label: "Equipo del trasfondo", href: S.background, focusId: "bg-equipment", errorKey: "background.equipment", message: "Elige una de las opciones de equipo." });
  else
    for (const c of choosePacks(bgData?.equipment, form.bgEquipment))
      if (!form.bgEquipmentPicks[c.index]) missing.push({ label: `Trasfondo: ${c.pack.choose!.label}`, href: S.background, errorKey: "background.equipmentPicks", message: "Elige el objeto que falta de esta opción." });
  if (bgData && !bgData.feat && !form.bgFeat) missing.push({ label: "Dote de origen", href: S.background, focusId: "background-feat", errorKey: "background.feat", message: "Elige una dote de origen." });
  if (subclassOptions.length && !form.subclass) missing.push({ label: "Subclase", href: S.klass, focusId: "subclass", errorKey: "classes.0.subclass", message: "Elige una subclase." });
  for (const p of unfinished(pending, form.classChoices)) missing.push({ label: p.label, href: S.klass });
  if (spellsMissing) missing.push({ label: "Conjuros", href: S.spells, ...(spellPending ? { errorKey: `levels.0.choices.${spellPending.source}`, message: "Elige los conjuros que faltan." } : {}) });
  for (const p of featPendings) {
    if (featSpellsLeft(p)) missing.push({ label: p.label, href: p === bgFeatPending ? S.background : S.klass, errorKey: `levels.0.choices.${p.source}`, message: "Elige los conjuros y la característica que faltan." });
  }
  if (classData && !form.classEquipment && letters(classData.equipment).length) missing.push({ label: "Equipo de clase", href: S.klass, focusId: "class-equipment", errorKey: "classes.0.equipment", message: "Elige una de las opciones de equipo." });
  else if (classData)
    for (const c of choosePacks(classData.equipment, form.classEquipment))
      if (!form.classEquipmentPicks[c.index]) missing.push({ label: `Clase: ${c.pack.choose!.label}`, href: S.klass, errorKey: "classes.0.equipmentPicks", message: "Elige el objeto que falta de esta opción." });
  if (form.languageChoices.filter(Boolean).length < languageTotal(slots)) missing.push({ label: "Idiomas", href: S.languages, errorKey: "languageChoices", message: "Elige los idiomas que faltan." });
  if (Object.values(filledBase()).some((v) => v === null) || !abilitiesValid)
    missing.push({ label: "Puntuaciones de característica", href: S.abilities, errorKey: "baseAbilities", message: "Completa las puntuaciones: ninguna puede quedar vacía ni pasar de 20." });
  if (bgData && !checkBackgroundBonus(form.bonus, bgData.abilities))
    missing.push({ label: "Bonificación del trasfondo", href: S.abilities, errorKey: "background.abilities", message: "Reparte los 3 puntos del trasfondo." });

  // ---- pasos ----
  // Paso de cada error del servidor (los de la dote del trasfondo y los conjuros de clase tienen su propio paso)
  const errorStep = (k: string): string | null => {
    if (["name", "pronouns", "campaign", "portrait", "image", "status"].includes(k)) return S.identity;
    if (k === "species" || k === "lineage" || k.startsWith("speciesChoices")) return S.species;
    if (k.startsWith("background.abilities")) return S.abilities;
    if (k.startsWith("background") || (bgFeatPending && k === `levels.0.choices.${bgFeatPending.source}`)) return S.background;
    if (spellPending && k === `levels.0.choices.${spellPending.source}`) return S.spells;
    if (k.startsWith("classes") || k.startsWith("levels.0.choices")) return S.klass;
    if (k === "languageChoices") return S.languages;
    if (["abilityMethod", "baseAbilities", "rolls"].includes(k)) return S.abilities;
    if (["alignment", "age", "xp", "appearance", "backstory", "notes"].includes(k)) return S.info;
    return null;
  };
  const baseSteps: CreatorStep[] = [
    // Orden del Manual del Jugador 2024: clase, origen (trasfondo, especie e idiomas), características y detalles
    { href: S.identity, label: "Identidad", title: "Identidad", description: "Cómo se llama tu personaje y cómo se presenta.", icon: STEP_ICON("identity"), optional: false },
    { href: S.klass, label: "Clase", title: "Clase", description: "Su oficio: rasgos de nivel 1, habilidades y equipo inicial.", icon: STEP_ICON("class"), optional: false },
    ...(casting && form.klass ? [{ href: S.spells, label: "Conjuros", title: "Conjuros iniciales", description: "Prepararás tus conjuros desde la pestaña Conjuros de la ficha.", icon: STEP_ICON("spells"), optional: false }] : []),
    { href: S.background, label: "Trasfondo", title: "Trasfondo", description: "De dónde viene: características, dote, habilidades y equipo.", icon: STEP_ICON("background"), optional: false },
    { href: S.species, label: "Especie", title: "Especie", description: "Su linaje: tamaño, velocidad y rasgos innatos.", icon: STEP_ICON("dna"), optional: false },
    { href: S.languages, label: "Idiomas", title: "Idiomas", description: "Las lenguas que conoce tu personaje.", icon: STEP_ICON("languages"), optional: false },
    { href: S.abilities, label: "Características", title: "Puntuaciones de característica", description: "Reparte sus puntuaciones y la bonificación del trasfondo.", icon: STEP_ICON("abilities"), optional: false },
    ...(!recreate ? [{ href: S.info, label: "Revisión", title: "Revisión y biografía", description: "Comprueba tus decisiones antes de crearlo. La biografía es opcional: podrás completarla desde la ficha.", icon: STEP_ICON("information"), optional: true }] : []),
  ].map(({ href, optional, ...s }) => ({
    ...s,
    id: stepId(href),
    pending: optional ? null : missing.some((m) => m.href === href) || Object.keys(errors).some((k) => errorStep(k) === href),
    seen: !seenSteps || seenSteps.has(stepId(href)) || activeStep === stepId(href),
  }));
  /* Avance por requisitos, no por campos vacíos: se puede volver a cualquier paso anterior, pero no saltar más allá del
     primero al que le falta algo obligatorio (lo opcional, como Información, nunca bloquea). Si un cambio deja incompleto
     un paso anterior, los siguientes vuelven a bloquearse hasta resolverlo. */
  const firstBlocked = baseSteps.findIndex((s) => s.pending === true);
  const steps: CreatorStep[] = baseSteps.map((s, i) => ({ ...s, locked: firstBlocked >= 0 && i > firstBlocked }));
  /* (el paso de la dirección puede no existir: sin clase lanzadora no hay Conjuros; o estar bloqueado: se lleva al
     primero que falta). Al paso en el que ya se está no se le saca aunque quede bloqueado: elegir un trasfondo que
     repite una habilidad de clase deja la clase incompleta, pero no debe saltar a Clase a mitad de elegir; se avisa
     y Siguiente lleva allí. */
  const requested = steps.find((s) => s.id === activeStep);
  const staysHere = !!requested?.locked && (!seenSteps || seenSteps.has(requested.id));
  const current = requested && (!requested.locked || staysHere) ? requested : requested ? steps[firstBlocked] : steps[0];
  // Lo que falta en el paso actual y, tras pulsar Siguiente sin tenerlo, su aviso junto a cada campo (desaparece solo al
  // completarlo, sin tocar los errores del servidor)
  const currentMissing = missing.filter((m) => stepId(m.href) === current.id);
  // Lo que falta en el orden de los pasos (para la ficha lateral y el botón de crear)
  const orderedMissing = [...missing].sort((a, b) => steps.findIndex((s) => `#${s.id}` === a.href) - steps.findIndex((s) => `#${s.id}` === b.href));
  const showBlock = blockedStep === current.id && currentMissing.length > 0;
  // El aviso de habilidades repetidas, mientras la clase siga incompleta y en los pasos a los que afecta
  const skillNoticeShown = !!skillNotice && !!steps.find((s) => `#${s.id}` === S.klass)?.pending
    && [S.klass, S.background, S.species].includes(`#${current.id}` as typeof S.klass);
  const shownErrors: Record<string, string> = {
    ...(showBlock ? Object.fromEntries(currentMissing.filter((m) => m.errorKey).map((m) => [m.errorKey!, m.message ?? `Falta: ${m.label}.`])) : {}),
    ...errors,
  };
  // Siguiente: si falta algo obligatorio en este paso, se queda, lo explica y lleva al primer campo pendiente
  function next() {
    if (current.pending && currentMissing.length > 0) {
      setBlockedStep(current.id);
      goToMissing(currentMissing[0]);
      return;
    }
    setBlockedStep(null);
    goToStep(steps[steps.indexOf(current) + 1].id);
  }

  function showStep(id: string) {
    setActiveStep(id);
    // Al salir de un paso también cuenta como visto el primero, que no está en la dirección al entrar
    setSeenSteps((seen) => seen && new Set(seen).add(id).add(current.id));
    history.replaceState(null, "", `#${id}`);
  }
  // Muestra el paso, sube a la barra de progreso y deja el foco en su título (sin abrir ningún desplegable)
  function goToStep(id: string) {
    flushSync(() => showStep(id));
    formRef.current?.scrollIntoView();
    document.getElementById(`${id}-title`)?.focus({ preventScroll: true });
  }
  // Muestra el paso de lo que falta y lleva el foco a ese control
  function goToMissing(item: MissingItem) {
    flushSync(() => showStep(stepId(item.href)));
    focusSection(item.href, item.focusId);
  }

  /* Tras elegir el trasfondo, el foco va a lo que queda pendiente en ese paso (equipo, dote de origen…), una vez pintado:
     después de que el combo devuelva el foco a su campo */
  const focusPendingOf = useRef<string | null>(null);
  useEffect(() => {
    const step = focusPendingOf.current;
    if (!step) return;
    focusPendingOf.current = null;
    const item = missing.find((m) => stepId(m.href) === step && m.focusId);
    if (item) focusSection(item.href, item.focusId);
  });

  // ---- cambios con efectos en cadena ----
  // Errores de las elecciones de clase (se borran juntos al cambiar algo que les afecta)
  const choiceErrorKeys = () => Object.keys(errors).filter((k) => k.startsWith("levels.0.choices"));
  // Las habilidades que pasa a dar otra fuente dejan de estar elegidas en las elecciones de clase
  const withoutSkills = (values: ChoiceValues, skills: string[]): ChoiceValues => {
    const lower = skills.map((s) => s.toLowerCase());
    return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v.map((s) => (lower.includes(s.toLowerCase()) ? "" : s))]));
  };

  /* Habilidades de clase que acaba de quitar un trasfondo o una especie que ya las da (se elige otra en Clase): se
     avisa en el paso donde se está, sin sacar de él */
  const noticeRemoved = (skills: string[], from: string) => {
    const lower = skills.map((x) => x.toLowerCase());
    const removed = (form.classChoices[SKILLS_SOURCE] ?? []).filter((x) => x && lower.includes(x.toLowerCase()));
    setSkillNotice(removed.length ? { skills: removed, from } : null);
  };

  function chooseSpecies(ref: Ref | null) {
    if (sameRef(ref, form.species)) return;
    const data = findOption(props.species, ref)?.data as SpeciesData | undefined;
    noticeRemoved(data?.skills.fixed ?? [], "Tu especie");
    update(
      { species: ref, lineage: null, speciesSkills: [], size: null, classChoices: withoutSkills(form.classChoices, data?.skills.fixed ?? []) },
      "species", "lineage", "speciesChoices.skills", "speciesChoices.size", ...choiceErrorKeys(),
    );
  }
  function chooseBackground(ref: Ref | null) {
    if (sameRef(ref, form.background)) return;
    if (ref) focusPendingOf.current = stepId(S.background);
    const data = findOption(props.backgrounds, ref)?.data as BackgroundData | undefined;
    // Las habilidades de especie y de clase no pueden repetir las del nuevo trasfondo
    const skills = data?.skills ?? [];
    noticeRemoved(skills, "Tu trasfondo");
    const speciesSkills = form.speciesSkills.map((s) => (skills.includes(s) ? "" : s));
    update(
      {
        background: ref, bonus: {}, bgEquipment: "", bgFeat: null, bgEquipmentPicks: {}, speciesSkills, classChoices: withoutSkills(form.classChoices, skills),
        // (los de la dote del trasfondo anterior dejan de valer)
        ...withoutFeatSpells(bgFeatPending ? [bgFeatPending.source] : []),
      },
      "background", "background.feat", "background.abilities", "background.equipment", "background.equipmentPicks", "speciesChoices.skills",
      ...choiceErrorKeys(),
    );
  }
  function chooseSpeciesSkills(skills: string[]) {
    // Una habilidad elegida para la especie deja de estar disponible como habilidad de clase
    update(
      { speciesSkills: skills, classChoices: withoutSkills(form.classChoices, skills.filter(Boolean)) },
      "speciesChoices.skills", ...choiceErrorKeys(),
    );
  }
  // Quita los conjuros elegidos con unas dotes o invocaciones (por fuente)
  function withoutFeatSpells(sources: string[]): Pick<FormState, "featSpells" | "featAbility"> {
    const drop = <T,>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => !sources.includes(k)));
    return { featSpells: drop(form.featSpells), featAbility: drop(form.featAbility) };
  }
  function chooseClass(ref: Ref | null) {
    if (sameRef(ref, form.klass)) return;
    setSkillNotice(null);
    update(
      {
        klass: ref, subclass: null, classChoices: {}, classEquipment: "", classEquipmentPicks: {}, spells: emptySpellPick(),
        ...withoutFeatSpells(invocationPending.map((p) => p.source)),
        // Los idiomas que ya no valen con la nueva clase (huecos de menos, uno que ya da la clase) se quitan
        languageChoices: pruneLanguages(
          form.languageChoices, languageSlotsFor(classLevelsOf(ref), props.languages), fixedLanguages(classLevelsOf(ref)), typeOf,
        ),
      },
      "classes", "classes.0", "classes.0.level", "classes.0.subclass", "classes.0.equipment", "classes.0.equipmentPicks",
      "languageChoices", ...choiceErrorKeys(),
    );
  }
  const spellErrorKeys = () => ["levels.0.choices", ...(spellPending ? [`levels.0.choices.${spellPending.source}`] : [])];
  function chooseClassOption(source: string, value: string[]) {
    update({ classChoices: { ...form.classChoices, [source]: value } }, "levels.0.choices", `levels.0.choices.${source}`);
  }

  async function requestRolls() {
    const res = await fetch("/api/dice/ability-rolls", { method: "POST" });
    const data = await res.json().catch(() => null);
    if (!res.ok || !Array.isArray(data?.values) || typeof data?.token !== "string") throw new Error("tiradas");
    const dice = Array.isArray(data.dice) ? (data.dice as number[][]) : undefined;
    update({ rolls: { values: data.values, token: data.token, ...(dice ? { dice } : {}) } }, "rolls", "baseAbilities");
  }

  // ---- envío ----
  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!abilitiesValid || loading) return;
    setFormError("");
    // Con algo pendiente no se envía (con huecos de idioma, además, las posiciones de lo elegido se desplazarían)
    if (missing.length > 0) return;
    if (recreate && !confirming) {
      setConfirming(true);
      return;
    }

    const xp = form.xp.trim() === "" ? 0 : Number(form.xp); // NaN viaja como null y el servidor lo rechaza
    const sheet = {
      version: 1,
      species: form.species ? { ref: form.species, name: "" } : null,
      lineage: form.lineage ? { ref: form.lineage, name: "" } : null,
      background: form.background
        ? {
          ref: form.background, name: "", abilities: form.bonus, equipment: form.bgEquipment,
          ...(bgData && !bgData.feat && form.bgFeat ? { feat: form.bgFeat } : {}),
          equipmentPicks: prunePicks(form.bgEquipmentPicks, bgData?.equipment, form.bgEquipment),
        }
        : null,
      classes: [form.klass
        ? {
          ref: form.klass, name: "", level: 1, subclass: form.subclass ? { ref: form.subclass, name: "" } : null, equipment: form.classEquipment,
          equipmentPicks: prunePicks(form.classEquipmentPicks, classData?.equipment, form.classEquipment),
          choices: [
            ...choicesFor(pending, form.classChoices),
            ...(spellPending ? [spellChoiceOf(spellPending, form.spells)].filter((c) => !!c) : []),
            ...featPendings.flatMap((p) => {
              const c = featSpellsChoiceOf(p, form.featSpells[p.source], form.featAbility[p.source] ?? "");
              return c ? [c] : [];
            }),
          ],
        }
        : null],
      abilityMethod: form.method,
      baseAbilities: filledBase(),
      rolls: form.method === "roll" ? form.rolls : null,
      speciesChoices: { skills: form.speciesSkills.filter(Boolean), size: form.size },
      alignment: form.alignment,
      appearance: form.appearance,
      age: form.age,
      languages: form.languages,
      languageChoices: form.languageChoices.filter((r) => !!r),
      notes: form.notes,
      xp,
      hp: { max: null, current: null, temp: 0 },
    };

    const fd = new FormData();
    fd.set("system", props.systemId);
    fd.set("name", form.name.trim());
    fd.set("pronouns", form.pronouns.join(","));
    fd.set("status", form.status);
    fd.set("campaign", campaign?.id ?? "");
    fd.set("books", props.chosenBooks.join(","));
    fd.set("backstory", form.backstory);
    fd.set("sheet", JSON.stringify(sheet));
    if (portrait) fd.set("portrait", portrait);
    else if (presetPortrait) fd.set("presetPortrait", presetPortrait);
    if (image) fd.set("image", image);
    else if (presetImage) fd.set("presetImage", presetImage);
    if (draftId) fd.set("draft", draftId);

    setLoading(true);
    try {
      const res = recreate
        ? await fetch(`/api/characters/${recreate.characterId}/creation`, { method: "PUT", body: fd })
        : await fetch("/api/characters", { method: "POST", body: fd });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setConfirming(false);
        if (data?.errors) {
          setErrors(data.errors);
          // Al paso del primer error, en el orden del asistente (los errores generales se ven desde cualquiera)
          const failed = Object.keys(data.errors).map(errorStep);
          const first = steps.find((s) => failed.includes(`#${s.id}`));
          if (first) showStep(first.id);
          setScrollTick((t) => t + 1);
        } else setFormError(data?.error ?? `El servidor ha respondido con un error (${res.status}).`);
        return;
      }
      submitted.current = true;
      try {
        localStorage.removeItem(draftKey);
        // Las tiradas son de un solo personaje: los borradores de otras campañas del sistema las pierden
        // (si no, el siguiente personaje empezaría con ellas). Al rehacer no se tocan.
        if (!recreate) {
          const prefix = `roll2go:new-character:${props.systemId}:`;
          for (const key of Object.keys(localStorage).filter((k) => k.startsWith(prefix))) {
            const clean = draftWithoutRolls(localStorage.getItem(key) ?? "");
            if (clean !== null) localStorage.setItem(key, clean);
          }
        }
      } catch {
        // almacenamiento no disponible
      }
      router.push(recreate ? `/characters/${recreate.characterId}?saved=creation` : `/characters/${data.id}`);
      router.refresh();
    } catch {
      setConfirming(false);
      setFormError("No se pudo conectar con el servidor.");
    } finally {
      setLoading(false);
    }
  }

  // Conjuros de una dote o invocación (en la sección de la que sale: trasfondo o clase)
  const featSpellsSection = (p: PendingChoice, id: string) => {
    const errorKey = `levels.0.choices.${p.source}`;
    const ready = spellStatus(pendingSpellLists(p));
    return (
      <StepBlock key={p.source} title={p.label} icon={Wand2} className="animate-fade-in">
        {ready !== "ready" ? <SpellListsStatus error={ready === "error"} onRetry={retrySpells} /> : <FeatSpellsStep
          id={id}
          p={p}
          spells={spells}
          granted={grantedFor(p.source)}
          value={form.featSpells[p.source] ?? emptySpellPick()}
          onChange={(v) => update({ featSpells: { ...form.featSpells, [p.source]: v } }, errorKey)}
          ability={form.featAbility[p.source] ?? ""}
          onAbility={(a) => update({ featAbility: { ...form.featAbility, [p.source]: a } }, errorKey)}
          characterId={recreate?.characterId ?? null}
          campaignId={campaign?.id ?? null}
        />}
        <FieldError errors={shownErrors} keys={[errorKey]} />
      </StepBlock>
    );
  };

  // Errores sin un campo propio en el formulario: se muestran junto al botón
  // (el legado solo tiene campo si la especie tiene legados; las elecciones de clase, en su sección)
  // (al rehacer no están las secciones de campaña, imágenes, estado ni información)
  const shown = (k: string) =>
    k === "lineage"
      ? hasLineages
      : (SHOWN_ERRORS.has(k) && !(recreate && NOT_ON_RECREATE.has(k))) || k.startsWith("levels.0.choices");
  const generalErrors = Object.entries(errors).filter(([k]) => !shown(k));
  const errorCount = Object.keys(errors).length;
  const classIdentifier = form.klass ? (cache[refKey(form.klass)]?.identifier || bareName(form.klass.key)) : null;
  const speciesIdentifier = form.species ? (cache[refKey(form.species)]?.identifier || bareName(form.species.key)) : "";
  const stepProps = (href: string) => {
    const i = steps.findIndex((s) => `#${s.id}` === href);
    return { step: steps[i], number: i + 1, total: steps.length, active: steps[i].id === current.id };
  };
  const currentIndex = steps.indexOf(current);
  const isLast = currentIndex === steps.length - 1;
  const complete = missing.length === 0;
  // Lo que queda tras este paso es solo opcional (Información): se puede crear ya o añadir la biografía
  const onlyBioLeft = complete && !isLast && steps.slice(currentIndex + 1).every((s) => s.pending === null);
  const summaryLine = [speciesOpt, classOpt, bgOpt].filter((o) => !!o).map((o) => nameOf(o!)).join(" · ");
  const progress = {
    done: steps.filter((s) => s.pending !== null && s.seen && s.pending === false).length,
    total: steps.filter((s) => s.pending !== null).length,
  };

  /* «Guardar borrador»: el primero crea el borrador en la cuenta (y su id pasa a la dirección, para que recargar lo
     siga); los siguientes lo sustituyen. Se guarda también lo que enseña su tarjeta en «Mis personajes». El retrato y la
     ilustración no van en el borrador. Si el borrador ya no existe (descartado en otro sitio), se crea otro. */
  async function saveDraft(): Promise<boolean> {
    setDraftState({ status: "saving" });
    const data = JSON.stringify(form);
    const body = JSON.stringify({
      system: props.systemId, campaign: campaign?.id ?? "", books: props.chosenBooks, data,
      name: form.name, line: summaryLine, classIcon: classIdentifier ?? "", stepsDone: progress.done, stepsTotal: progress.total,
    });
    const send = (id: string | null) => fetch(id ? `/api/characters/drafts/${id}` : "/api/characters/drafts", {
      method: id ? "PUT" : "POST", headers: { "Content-Type": "application/json" }, body,
    });
    try {
      let res = await send(draftId);
      if (res.status === 404 && draftId) res = await send(null);
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setDraftState({ status: "error", message: json?.error ?? json?.errors?.data ?? "No se pudo guardar el borrador." });
        return false;
      }
      if (json?.id) {
        setDraftId(json.id);
        const url = new URL(window.location.href);
        url.searchParams.set("draft", json.id);
        history.replaceState(null, "", url.toString());
      }
      setSavedJson(data);
      setDraftState({ status: "saved" });
      return true;
    } catch {
      setDraftState({ status: "error", message: "No se pudo conectar con el servidor." });
      return false;
    }
  }

  /* Cambios sin guardar: los que no están en el borrador (un formulario nuevo sin tocar no cuenta). Con ellos, salir
     por un enlace abre el aviso de guardar o descartar, y recargar o cerrar la pestaña pide confirmar al navegador. */
  const formJson = JSON.stringify(form);
  const dirty = !recreate && !loading && formJson !== savedJson && (draftId !== null || !isUntouched(form, blank));
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (submitted.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    // En fase de captura, antes que los enlaces de Next: solo los que llevan a otra página (los pasos y la ficha de un
    // conjuro se quedan en esta)
    const onClick = (e: MouseEvent) => {
      if (submitted.current || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!a || (a.target && a.target !== "_self") || a.hasAttribute("download")) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      setLeaveTo(url.pathname + url.search + url.hash);
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
  // «Guardado» se borra al volver a cambiar algo
  const draftStatus = draftState.status === "saved" && dirty ? "idle" : draftState.status;

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="scroll-mt-24 space-y-6">
      {/* Asistente en modo personaje con la etapa, el paso actual y el borrador. Rehacer la creación es editar un
          personaje que ya existe (el asistente usa su ficha guardada). */}
      <AssistantContextScope
        scope={recreate
          ? { mode: "character", stage: "edition", characterId: recreate.characterId, systemId: props.systemId, title: form.name.trim() || "Tu personaje" }
          : {
              mode: "character", stage: "creation", systemId: props.systemId,
              ...(campaign ? { campaignId: campaign.id, campaign: { id: campaign.id, name: campaign.name } } : {}),
              // Cada borrador guardado tiene su propia conversación con el asistente
              ...(draftId ? { draftId } : {}),
              step: current.id, stepLabel: current.label, title: form.name.trim() || "Nuevo personaje",
              summary: [summaryLine, classOpt ? "Nivel 1" : ""].filter(Boolean).join(" · "),
              ...(shownPortrait ? { portraitUrl: shownPortrait } : {}),
              // Solo las elecciones que cambian las reglas; el servidor lo valida y lo trata como provisional
              draft: {
                name: form.name.trim().slice(0, 80),
                species: form.species, lineage: form.lineage, size: form.size, speciesSkills: form.speciesSkills.filter(Boolean),
                background: form.background, bonus: form.bonus, bgFeat: form.bgFeat,
                klass: form.klass, subclass: form.subclass, classSkills: (form.classChoices[SKILLS_SOURCE] ?? []).filter(Boolean),
                method: form.method, base: form.base, missing: orderedMissing.map((m) => m.label).slice(0, 20),
              },
            }}
      />
      <CreatorStepper steps={steps} current={current.id} onGo={goToStep} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          {/* Al intentar avanzar sin lo obligatorio: qué falta exactamente en este paso, con enlace a cada campo */}
          {showBlock && (
            <div role="alert" className="flex animate-fade-in gap-3 rounded-xl border border-brand-soft/40 bg-brand-soft/5 p-4 text-sm">
              <CircleAlert size={20} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-heading font-bold text-fg">{current.label}: falta completar</p>
                <p className="mt-0.5 text-muted">Para continuar necesitas:</p>
                <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
                  {currentMissing.map((m) => (
                    <li key={m.label}>
                      <StepAnchor href={m.href} onGo={() => goToMissing(m)} className="font-semibold text-brand-soft hover:underline">{m.label}</StepAnchor>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          {/* Una habilidad de clase que ahora da el trasfondo o la especie: se avisa en el paso donde se está */}
          {skillNoticeShown && skillNotice && (
            <div role="status" className="flex animate-fade-in gap-3 rounded-xl border border-brand-soft/40 bg-brand-soft/5 p-4 text-sm">
              <CircleAlert size={20} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
              <p className="min-w-0 text-fg">
                {skillNotice.from} ya te da {skillNotice.skills.map(skillName).join(" y ")}, que habías elegido como
                habilidad de clase. Elige otra en el paso{" "}
                <StepAnchor href={S.klass} onGo={() => goToStep(stepId(S.klass))} className="font-semibold text-brand-soft hover:underline">Clase</StepAnchor>.
              </p>
            </div>
          )}
          {/* Identidad */}
          <StepSection {...stepProps(S.identity)}>
            <div className="space-y-6">
              <div>
                <label htmlFor="name" className={labelClass}>Nombre *</label>
                <div className="flex flex-wrap items-start gap-2">
                  <input
                    id="name"
                    className={`${field} min-w-0 flex-1`}
                    maxLength={LIMITS.name}
                    value={form.name}
                    placeholder="¿Cómo se llama tu personaje?"
                    onChange={(e) => update({ name: e.target.value }, "name")}
                  />
                  <NameGeneratorButton
                    species={speciesIdentifier}
                    pronouns={form.pronouns}
                    onName={(name) => update({ name }, "name")}
                  />
                </div>
                <FieldError errors={shownErrors} keys={["name"]} />
              </div>

              <div>
                <PronounsField value={form.pronouns} onChange={(pronouns) => update({ pronouns }, "pronouns")} />
                <FieldError errors={shownErrors} keys={["pronouns"]} />
              </div>

              {!recreate && (
                <>
                  {campaign && (
                    <div>
                      <label htmlFor="campaign" className={labelClass}>Campaña</label>
                      <input id="campaign" className={`${field} cursor-not-allowed`} value={campaign.name} readOnly disabled />
                    </div>
                  )}
                  <FieldError errors={shownErrors} keys={["campaign"]} />

                  <ImageFields
                    errors={shownErrors}
                    onPortrait={setPortrait}
                    onImage={setImage}
                    preset={presetPortrait}
                    onPreset={setPresetPortrait}
                    presetImage={presetImage}
                    onPresetImage={setPresetImage}
                    catalog={props.portraitCatalog ?? []}
                    species={speciesIdentifier}
                  />

                  <div>
                    <h3 className={labelClass}>Estado</h3>
                    <StatusField value={form.status} onChange={(status) => update({ status }, "status")} errors={shownErrors} compact />
                  </div>
                </>
              )}
            </div>
          </StepSection>

          {/* Especie */}
          <StepSection {...stepProps(S.species)}>
            <div>
              <div>
                <OptionCards id="species" label="Especie" kind="species" options={props.species} lineages={props.lineages} value={form.species} onChange={chooseSpecies} />
                <FieldError errors={shownErrors} keys={["species"]} />
              </div>

              {hasLineages && (
                <StepBlock className="animate-fade-in">
                  <RuleSelect
                    id="lineage"
                    label={form.species && isEdition2024(form.species.key) ? "Legado" : "Subespecie"}
                    options={lineageOptions}
                    value={form.lineage}
                    onChange={(ref) => update({ lineage: ref }, "lineage")}
                  />
                  <FieldError errors={shownErrors} keys={["lineage"]} />
                  {form.lineage && <Description entry={cache[refKey(form.lineage)]} />}
                </StepBlock>
              )}

              {speciesData?.skills.choose && (
                <StepBlock>
                  <SkillPicker
                    id="species-skills"
                    label="Habilidades de especie"
                    count={speciesData.skills.choose.count}
                    options={speciesData.skills.choose.from
                      .filter((s) => speciesLocked[s] === undefined)
                      .map((s) => ({ id: s, label: skillName(s) }))}
                    value={form.speciesSkills}
                    onChange={chooseSpeciesSkills}
                    hint={Object.keys(speciesLocked).length ? `Ya tienes: ${lockedHint(speciesLocked)}.` : undefined}
                  />
                  <FieldError errors={shownErrors} keys={["speciesChoices.skills"]} />
                </StepBlock>
              )}

              {speciesData && speciesData.size.length > 1 && (
                <StepBlock>
                  <label htmlFor="size" className={labelClass}>Tamaño</label>
                  <NativeSelect
                    id="size"
                    className="max-w-xs"
                    filled={!!form.size}
                    value={form.size ?? ""}
                    onChange={(e) => update({ size: (e.target.value || null) as Size | null }, "speciesChoices.size")}
                  >
                    <option value="">Elige un tamaño…</option>
                    {speciesData.size.map((s) => <option key={s} value={s}>{sizeName(s)}</option>)}
                  </NativeSelect>
                  <FieldError errors={shownErrors} keys={["speciesChoices.size"]} />
                </StepBlock>
              )}

              {/* Las elecciones obligatorias van antes; la descripción larga, al final y plegada */}
              {form.species && (
                <StepBlock title={`Sobre ${speciesOpt ? nameOf(speciesOpt) : "la especie"}`}>
                  <Description entry={cache[refKey(form.species)]} kind="species" />
                </StepBlock>
              )}
            </div>
          </StepSection>

          {/* Trasfondo */}
          <StepSection {...stepProps(S.background)}>
            <BackgroundPicker options={props.backgrounds} value={form.background} onChange={chooseBackground} />
            <FieldError errors={shownErrors} keys={["background"]} />
            {/* La descripción del trasfondo es la misma lista que «Rasgos del trasfondo» y el equipo de abajo: solo se
                enseña mientras carga o si el trasfondo no trae datos estructurados */}
            {form.background && !bgData && <Description entry={cache[refKey(form.background)]} />}
            {bgData && (
              <>
                <StepBlock title="Rasgos del trasfondo" icon={ListChecks}>
                  {/* Propiedad arriba, en pequeño; su valor debajo, en el color del texto: se lee como una ficha */}
                  <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                    {[
                      { label: "Características que mejora", value: bgData.abilities.map((a) => ABILITY_NAMES[a]).join(", ") },
                      ...(bgData.feat ? [{ label: "Dote de origen", value: (() => {
                        const feat = cache[refKey(bgData.feat)];
                        return feat ? nameOf(feat) : bareName(bgData.feat.key);
                      })() }] : []),
                      { label: "Habilidades", value: bgData.skills.map(skillName).join(", ") },
                      { label: "Herramientas", value: bgData.tools.map(toolName).join(", ") },
                      ...(bgOpt?.bookName ? [{ label: "Libro", value: bgOpt.bookName }] : []),
                    ].map((row) => (
                      <div key={row.label}>
                        <dt className="text-xs font-semibold text-muted">{row.label}</dt>
                        <dd className="mt-0.5 font-semibold text-fg">{row.value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                </StepBlock>
                {!bgData.feat && (
                  <StepBlock>
                    <RuleSelect
                      id="background-feat"
                      label="Dote de origen"
                      options={originFeats}
                      value={form.bgFeat}
                      onChange={(ref) => update({ bgFeat: ref }, "background.feat")}
                    />
                    <FieldError errors={shownErrors} keys={["background.feat"]} />
                    {form.bgFeat && <Description entry={cache[refKey(form.bgFeat)]} />}
                  </StepBlock>
                )}
                <StepBlock title="Equipo inicial del trasfondo" icon={Package}>
                  <EquipmentChoice
                    name="bg-equipment"
                    equipment={bgData.equipment}
                    value={form.bgEquipment}
                    onChange={(l) => update({ bgEquipment: l, bgEquipmentPicks: {} }, "background.equipment", "background.equipmentPicks")}
                    cache={cache}
                    picks={form.bgEquipmentPicks}
                    items={props.choiceItems}
                  />
                  <EquipmentPicks
                    idPrefix="bg-pick"
                    equipment={bgData.equipment}
                    letter={form.bgEquipment}
                    picks={form.bgEquipmentPicks}
                    onChange={(bgEquipmentPicks) => update({ bgEquipmentPicks }, "background.equipmentPicks")}
                    items={props.choiceItems}
                  />
                </StepBlock>
              </>
            )}
            <FieldError errors={shownErrors} keys={["background.equipment", "background.equipmentPicks"]} />
            {bgFeatPending && featSpellsSection(bgFeatPending, "creator-feat-spells")}
          </StepSection>

          {/* Clase */}
          <StepSection {...stepProps(S.klass)}>
            <OptionCards id="class" label="Clase inicial" kind="class" options={props.classes} value={form.klass} onChange={chooseClass} />
            <FieldError errors={shownErrors} keys={["classes", "classes.0", "classes.0.level", ...(subclassOptions.length ? [] : ["classes.0.subclass"])]} />
            {subclassOptions.length > 0 && (
              <StepBlock>
                <RuleSelect
                  id="subclass"
                  label={classData?.subclassTitle || "Subclase"}
                  options={subclassOptions}
                  value={form.subclass}
                  onChange={(ref) => update({ subclass: ref, classChoices: {} }, "classes.0.subclass", "levels.0.choices", ...choiceErrorKeys())}
                />
                <FieldError errors={shownErrors} keys={["classes.0.subclass"]} />
                {form.subclass && <Description entry={cache[refKey(form.subclass)]} />}
              </StepBlock>
            )}
            {classData && (
              <>
                <StepBlock>
                <ClassFeaturesSection
                  classData={classData}
                  pending={pending}
                  values={form.classChoices}
                  onChange={chooseClassOption}
                  cache={cache}
                  takenSkills={classLocked}
                  feats={props.feats}
                  optionalFeatures={props.optionalFeatures}
                  weapons={props.weapons}
                  errors={shownErrors}
                />
                </StepBlock>
                {invocationPending.map((p, i) => featSpellsSection(p, `creator-invocation-spells-${i}`))}
                <StepBlock title="Equipo inicial de clase" icon={Package}>
                  <EquipmentChoice
                    name="class-equipment"
                    equipment={classData.equipment}
                    value={form.classEquipment}
                    onChange={(l) => update({ classEquipment: l, classEquipmentPicks: {} }, "classes.0.equipment", "classes.0.equipmentPicks")}
                    cache={cache}
                    picks={form.classEquipmentPicks}
                    items={props.choiceItems}
                  />
                  <EquipmentPicks
                    idPrefix="class-pick"
                    equipment={classData.equipment}
                    letter={form.classEquipment}
                    picks={form.classEquipmentPicks}
                    onChange={(classEquipmentPicks) => update({ classEquipmentPicks }, "classes.0.equipmentPicks")}
                    items={props.choiceItems}
                  />
                </StepBlock>
              </>
            )}
            <FieldError errors={shownErrors} keys={["classes.0.equipment", "classes.0.equipmentPicks"]} />
            {/* Las decisiones de nivel 1 y el equipo, siempre a la vista; la descripción larga, al final y plegada */}
            {form.klass && (
              <StepBlock title={`Sobre ${classOpt ? nameOf(classOpt) : "la clase"}`}>
                <Description entry={cache[refKey(form.klass)]} kind="class" />
              </StepBlock>
            )}
          </StepSection>

          {/* Conjuros */}
          {casting && form.klass && (
            <StepSection {...stepProps(S.spells)}>
              {spellPending && (spellStatus([casting.listId]) !== "ready" ? (
                <SpellListsStatus error={spellStatus([casting.listId]) === "error"} onRetry={retrySpells} />
              ) : <SpellsStep
                id="creator-spells"
                casterName={casting.name}
                mode={casting.mode}
                listId={casting.listId}
                maxLevel={casting.maxLevel}
                pending={spellPending}
                spells={spells}
                held={NO_SPELLS}
                granted={grantedFor("class")}
                value={form.spells}
                onChange={(spells) => update({ spells }, ...spellErrorKeys())}
                characterId={recreate?.characterId ?? null}
                campaignId={campaign?.id ?? null}
              />)}
              <FieldError errors={shownErrors} keys={spellPending ? [`levels.0.choices.${spellPending.source}`] : []} />
            </StepSection>
          )}

          {/* Idiomas */}
          <StepSection {...stepProps(S.languages)}>
            <LanguagesSection
              fixed={fixed}
              slots={slots}
              languages={props.languages}
              choices={form.languageChoices}
              onChange={(languageChoices) => update({ languageChoices }, "languageChoices")}
              legacyText={form.languages}
            />
            <FieldError errors={shownErrors} keys={["languageChoices"]} />
          </StepSection>

          {/* Características */}
          <StepSection {...stepProps(S.abilities)}>
            <AbilityScores
              method={form.method}
              base={form.base}
              rolls={form.rolls?.values ?? null}
              rollDice={form.rolls?.dice ?? null}
              backgroundAbilities={bgData?.abilities ?? []}
              backgroundBonus={form.bonus}
              onChange={(n) =>
                update({ method: n.method, base: n.base, bonus: n.backgroundBonus }, "abilityMethod", "baseAbilities", "rolls", "background.abilities")
              }
              onRequestRolls={requestRolls}
            />
            {!bgData && (
              <p className="mt-3 text-sm text-muted">
                Elige un{" "}
                <StepAnchor href={S.background} onGo={() => goToStep(stepId(S.background))} className="font-semibold text-brand-soft hover:underline">trasfondo</StepAnchor>{" "}
                para repartir su bonificación.
              </p>
            )}
            <FieldError errors={shownErrors} keys={["abilityMethod", "baseAbilities", "rolls", "background.abilities"]} />
          </StepSection>

          {/* Información */}
          {!recreate && (
            <StepSection {...stepProps(S.info)}>
              {/* Todas las decisiones juntas antes de crear, cada una con su «Cambiar» (auditoría UI/UX 30-11, CRE-02) */}
              <ReviewList
                onGo={(href) => goToStep(stepId(href))}
                rows={[
                  { label: "Nombre", value: form.name.trim(), href: S.identity },
                  {
                    label: "Clase",
                    value: [classOpt ? nameOf(classOpt) : "", (form.classChoices[SKILLS_SOURCE] ?? []).filter(Boolean).map((k) => skillName(k)).join(", ")].filter(Boolean).join(" · "),
                    href: S.klass,
                  },
                  { label: "Trasfondo", value: bgOpt ? nameOf(bgOpt) : "", href: S.background },
                  { label: "Especie", value: speciesOpt ? nameOf(speciesOpt) : "", href: S.species },
                  {
                    label: "Idiomas",
                    value: form.languageChoices.filter((l): l is Ref => !!l).map((l) => { const o = findOption(props.languages, l); return o ? nameOf(o) : ""; }).filter(Boolean).join(", "),
                    href: S.languages,
                  },
                  {
                    label: "Características",
                    value: ABILITIES.map((a) => `${ABILITY_ABBR[a]} ${(form.base[a] ?? defaultBase(form.method) ?? 10) + (form.bonus[a] ?? 0)}`).join(" · "),
                    href: S.abilities,
                  },
                ]}
              />
              <InfoFields values={form} errors={shownErrors} onChange={update} hideLanguages collapsible />
            </StepSection>
          )}

          {/* Avisos y navegación entre pasos: fija abajo en todas las resoluciones, para no tener que bajar hasta el final
              de un paso largo (auditoría UI/UX 30-11, CRE-04 y CRE-06) */}
          <div className="sticky bottom-0 z-20 rounded-xl border border-line-strong bg-panel p-3 pr-16 shadow-overlay sm:p-4 sm:pr-16 md:pr-4">
            {(generalErrors.length > 0 || formError || !abilitiesValid || confirming) && (
              <div className="mb-4 space-y-2">
                {generalErrors.map(([k, msg]) => (
                  <p key={k} className="text-sm font-medium text-danger" role="alert" data-field-error>{msg}</p>
                ))}
                {formError && <p className="text-sm font-medium text-danger" role="alert">{formError}</p>}
                {!abilitiesValid && <p className="text-sm font-medium text-danger">Ninguna característica puede superar 20.</p>}
                {confirming && (
                  <p role="alert" className="flex animate-fade-in items-center gap-2 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-3 text-sm font-medium text-yellow-500">
                    <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />
                    Se reiniciará el inventario con el equipo inicial elegido y se vaciarán los conjuros preparados.
                  </p>
                )}
              </div>
            )}
            {/* En móvil, una sola fila: Anterior y Guardar solo con icono y sin el estado del guardado */}
            <div className="flex items-center justify-between gap-3 sm:flex-wrap">
              <div className="flex items-center gap-3 sm:flex-wrap">
                {currentIndex > 0 && (
                  <button type="button" onClick={() => goToStep(steps[currentIndex - 1].id)} className={`${secondaryButton} max-sm:px-3`} aria-label="Anterior">
                    <ChevronLeft size={16} aria-hidden="true" /> <span className="max-sm:hidden">Anterior</span>
                  </button>
                )}
                {/* Guardar en la cuenta para seguir más tarde (no al rehacer una creación) */}
                {!recreate && (
                  <>
                    {/* Con borde, como acción secundaria de verdad; al lado, si lo de ahora está guardado o no */}
                    <button
                      type="button"
                      onClick={() => void saveDraft()}
                      disabled={draftStatus === "saving" || (!dirty && draftId !== null)}
                      className={`${secondaryButtonSm} min-h-11 px-4`}
                    >
                      {draftStatus === "saving" ? <LoaderCircle size={15} className="animate-spin" aria-hidden="true" /> : <Save size={15} aria-hidden="true" />}
                      <span className="max-sm:sr-only">Guardar</span><span className="sr-only"> borrador</span>
                    </button>
                    <span aria-live="polite" className="text-xs max-sm:sr-only">
                      {(draftStatus === "saved" || (draftId !== null && !dirty && draftStatus !== "error")) && (
                        <span className="flex items-center gap-1 font-semibold text-success"><Check size={13} strokeWidth={3} aria-hidden="true" /> Cambios guardados</span>
                      )}
                      {draftId !== null && dirty && draftStatus === "idle" && <span className="text-muted">Cambios sin guardar</span>}
                      {draftStatus === "error" && <span className="text-danger">{draftState.message}</span>}
                    </span>
                  </>
                )}
              </div>
              <div className="flex items-center justify-end gap-3 sm:flex-wrap">
                {confirming && (
                  <button type="button" onClick={() => setConfirming(false)} disabled={loading} className="text-sm font-semibold text-muted hover:text-fg disabled:opacity-50">
                    Cancelar
                  </button>
                )}
                {/* Con todo lo obligatorio hecho y solo la biografía (opcional) por delante: añadirla o crear sin ella */}
                {!isLast && (
                  <button type="button" onClick={next} className={complete ? secondaryButton : primaryButton}>
                    {onlyBioLeft ? "Revisar" : "Siguiente"} <ChevronRight size={16} aria-hidden="true" />
                  </button>
                )}
                {/* Con cosas pendientes, el botón lleva a la primera en vez de enviar. No puede ser un envío que cambie de
                    paso: el botón desaparecería en mitad de su propio evento, y React necesita que siga en el formulario */}
                {(isLast || complete) && (
                  <button
                    type={complete ? "submit" : "button"}
                    onClick={complete ? undefined : () => goToMissing(orderedMissing[0])}
                    disabled={loading || !abilitiesValid}
                    // En móvil, antes del último paso solo cabe «Siguiente»: el atajo para crear queda para pantallas más anchas
                    className={`${complete ? primaryButton : secondaryButton} ${isLast ? "" : "max-sm:hidden"}`}
                  >
                    {loading && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                    {recreate ? (confirming ? "Sí, rehacer" : "Rehacer creación") : "Crear personaje"}
                    {!complete && (
                      <span className="rounded-full bg-line px-2 py-0.5 text-xs font-extrabold text-fg">
                        {missing.length} {missing.length === 1 ? "pendiente" : "pendientes"}
                      </span>
                    )}
                    {complete && errorCount > 0 && (
                      <span className="rounded-full bg-white/20 px-2 text-xs">
                        {errorCount} {errorCount === 1 ? "problema" : "problemas"}
                      </span>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* En móvil va plegado encima de los pasos; en escritorio, pegado bajo la barra de pasos. Si no cabe en la
            altura de la ventana, la columna se desplaza por dentro */}
        <div className="order-first lg:order-none lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
          <CharacterSummary
            name={form.name}
            classIcon={classIdentifier}
            portraitUrl={shownPortrait}
            line={summaryLine}
            sheet={previewSheet}
            entries={entries}
            hasSpecies={!!form.species}
            hasClass={!!form.klass}
            equipmentLoading={equipmentLoading && !!(form.bgEquipment || form.classEquipment)}
            equipment={equipmentLoading ? [] : equipmentNames}
            missing={orderedMissing}
            onMissing={goToMissing}
            progress={progress}
          />
        </div>
      </div>

      {leaveTo && (
        <LeaveDialog
          existing={draftId !== null}
          saving={draftStatus === "saving"}
          error={draftStatus === "error" ? draftState.message : undefined}
          onSave={async () => {
            if (await saveDraft()) {
              const to = leaveTo;
              setLeaveTo(null);
              router.push(to);
            }
          }}
          onDiscard={() => {
            const to = leaveTo;
            setSavedJson(formJson);
            setLeaveTo(null);
            router.push(to);
          }}
          onStay={() => setLeaveTo(null)}
        />
      )}
    </form>
  );
}

/* Aviso al salir del creador con cambios sin guardar: guardarlos como borrador o descartarlos (en un borrador ya
   guardado, solo los cambios: el borrador sigue como estaba). Escape o «Seguir editando» lo cierran sin salir. */
function LeaveDialog({ existing, saving, error, onSave, onDiscard, onStay }: {
  existing: boolean;
  saving: boolean;
  error?: string;
  onSave: () => void;
  onDiscard: () => void;
  onStay: () => void;
}) {
  const id = useId();
  const first = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useFocusTrap(box);
  useEffect(() => {
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onStay();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onStay]);
  return createPortal(
    <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div ref={box} role="alertdialog" aria-modal="true" aria-labelledby={`${id}-title`} aria-describedby={`${id}-text`} className="relative w-full max-w-xl animate-pop overflow-hidden rounded-2xl border border-line-strong bg-overlay shadow-overlay">
        <button type="button" onClick={onStay} aria-label="Cerrar y seguir editando" className="absolute right-4 top-4 grid size-9 place-items-center rounded-lg bg-surface/80 text-muted transition-colors hover:bg-line hover:text-fg">
          <X size={18} aria-hidden="true" />
        </button>
        <div className="p-6 pr-16 sm:p-8 sm:pr-16">
          <span aria-hidden="true" className="mb-5 grid size-14 place-items-center rounded-full border border-brand/50 bg-brand/15 text-brand-soft">
            <Save size={24} />
          </span>
          <h2 id={`${id}-title`} className="text-balance font-heading text-2xl font-extrabold leading-tight text-fg sm:text-3xl">
            {existing ? "Tienes cambios sin guardar" : "¿Guardar el personaje como borrador?"}
          </h2>
          <p id={`${id}-text`} className="mt-3 text-pretty leading-relaxed text-muted">
            {existing
              ? "Guárdalos en el borrador para no perderlos, o descártalos: el borrador seguirá como lo guardaste la última vez."
              : "Podrás seguir creándolo desde «Mis personajes». Si lo descartas, se perderá lo que has elegido."}
          </p>
          {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
        </div>
        {/* En móvil, apilados a todo el ancho con la acción principal arriba; desde sm, en una fila */}
        <div className="flex flex-col-reverse gap-3 border-t border-line bg-surface/30 px-6 py-5 sm:flex-row sm:items-center sm:justify-end sm:px-7">
          <button type="button" onClick={onStay} className="inline-flex items-center justify-center gap-2 rounded-md py-2 text-sm font-semibold text-muted transition-colors hover:text-fg sm:mr-auto sm:justify-start sm:pr-2">
            <ArrowLeft size={16} aria-hidden="true" /> Seguir editando
          </button>
          <button type="button" onClick={onDiscard} disabled={saving} className="flex items-center justify-center gap-2 rounded-md border border-line-strong bg-panel px-5 py-2.5 font-heading font-bold text-danger transition-colors not-disabled:hover:border-danger not-disabled:hover:bg-danger/10 disabled:opacity-50">
            <Trash2 size={16} aria-hidden="true" /> {existing ? "Descartar cambios" : "Descartar"}
          </button>
          <button ref={first} type="button" onClick={onSave} disabled={saving} className={`${primaryButton} justify-center`}>
            {saving ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <FileCheck size={16} aria-hidden="true" />} Guardar borrador
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// Errores que se muestran junto a su campo; el resto va junto al botón de crear
const SHOWN_ERRORS = new Set([
  "name", "species", "lineage", "speciesChoices.skills", "speciesChoices.size",
  "classes", "classes.0", "classes.0.level", "classes.0.subclass", "campaign", "portrait", "image",
  "status", "pronouns", "background", "background.equipment", "classes.0.equipment",
  "abilityMethod", "baseAbilities", "rolls", "background.abilities",
  "background.equipmentPicks", "classes.0.equipmentPicks", "languageChoices",
  "alignment", "age", "xp", "appearance", "backstory", "notes",
]);

// Campos que no aparecen al rehacer la creación
const NOT_ON_RECREATE = new Set([
  "campaign", "portrait", "image", "status", "alignment", "age", "xp", "appearance", "backstory", "notes",
]);
