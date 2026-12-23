"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award, ChevronLeft, ChevronRight, Globe, GraduationCap, LoaderCircle,
  Star, Swords, TrendingUp, type LucideIcon,
} from "lucide-react";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import Dialog from "@/app/components/ui/Dialog";
import type { CatalogEntry, EntryOption } from "@/lib/rules/catalog/types";
import { derive } from "@/lib/rules/dnd2024/derive";
import { characterFeats } from "@/lib/rules/dnd2024/derive/features";
import { chosenFeatSpells, featNameOfLabel, levelFeatSpellPending, type FeatWithData } from "@/lib/rules/dnd2024/spells/featSpells";
import { chosenSpells, knownSpellRefs } from "@/lib/rules/dnd2024/derive/spells";
import { knownLanguagesAt, languagePool } from "@/lib/rules/dnd2024/creation/languages";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { FEATURE_OPTION_LABELS } from "@/lib/rules/dnd2024/levels/featureChoices";
import { ABILITY_NAMES, skillName } from "@/lib/rules/dnd2024/sheet/labels";
import { heldArcana, heldBonusSpells, heldOptionalFeatures, heldPicks } from "@/lib/rules/dnd2024/levels/held";
import {
  meetsFeatPrerequisite, meetsMulticlass, multiclassRequirementRows, pendingChoices, withBonusCantrips, type PendingChoice,
} from "@/lib/rules/dnd2024/levels/pendingChoices";
import { featureChoiceOf, hpCurrentChange, stepShortLabel, stepTitle } from "@/lib/rules/dnd2024/levels/levelUpSteps";
import { crossSourceGranted, type GrantedSpell } from "@/lib/rules/dnd2024/spells/grantedSpells";
import { spellsSource } from "@/lib/rules/dnd2024/levels/spellPending";
import { LEVEL_CHANGED } from "@/lib/rules/dnd2024/levels/levelOps";
import { currentMasteries, masteryLabel } from "@/lib/rules/dnd2024/levels/masteries";
import type { Dnd2024SheetV2, LevelEntry } from "@/lib/rules/dnd2024/sheet/sheet";
import { emptySpellPick } from "@/lib/rules/dnd2024/spells/spellPicks";
import { pendingSpellLists } from "@/lib/rules/catalog/spellRows";
import { summarizeClasses } from "@/lib/rules/dnd2024/sheet/upgrade";
import {
  ABILITIES, type Ability, type BackgroundData, type ClassData, type FeatData, type ItemData, type Ref, type SubclassData,
} from "@/lib/rules/types";
import { nameFromKey, refFromKey, type ChoiceCtx } from "../creator/ClassFeaturesSection";
import CreatorStepper, { StepSection, type CreatorStep } from "../creator/CreatorSteps";
import useCatalogEntries from "../hooks/useCatalogEntries";
import ClassCard, { slotsText, type CompareRow, type SummaryChoice } from "./ClassCard";
import type { FeatureRow } from "./FeatureRows";
import DeleteLevel from "./DeleteLevel";
import {
  buildChoices, draftKeyOf, emptyAsi, featAbilityKey, missingChoice, parseDraft, slotsFor,
  type ChoiceEnv, type LevelUpState,
} from "./state";
import AsiStep from "./steps/AsiStep";
import BonusSpellsStep from "./steps/BonusSpellsStep";
import ChoiceRowsStep from "./steps/ChoiceRowsStep";
import ClassStep, { type ClassChoice } from "./steps/ClassStep";
import ConfirmStep from "./steps/ConfirmStep";
import FeaturesStep from "./steps/FeaturesStep";
import HpStep from "./steps/HpStep";
import PickStep from "./steps/PickStep";
import FeatSpellsStep from "./steps/FeatSpellsStep";
import SpellsStep from "./steps/SpellsStep";
import SubclassStep from "./steps/SubclassStep";
import SpellListsStatus from "../SpellListsStatus";
import useSpellLists from "../hooks/useSpellLists";

type Props = {
  characterId: string;
  characterName: string;
  campaignId: string | null;
  /** Dirección de la página de cada clase en el catálogo (por `refKey` de la clase). */
  classHrefs: Record<string, string>;
  sheet: Dnd2024SheetV2;
  /** Entradas de la hoja y de lo que puede ganar en este nivel (clases, rasgos nuevos, opciones, subclases). */
  entries: CatalogEntry[];
  classes: Ref[];
  /** Subclases de las clases que la ganan en su siguiente nivel. */
  subclasses: Ref[];
  feats: EntryOption[];
  optionalFeatures: EntryOption[];
  weapons: EntryOption[];
  /** Idiomas del catálogo (Explorador hábil y Pícaro). */
  languages: EntryOption[];
};

/** `label`: etiqueta corta de la barra de pasos (una línea); `title`: el título completo del paso. */
type Step = { id: string; label: string; title: string; p?: PendingChoice };

// Id fijo de la sección del paso visible (los de las elecciones llevan su `source`, que puede tener espacios)
const STEP_ID = "level-up-step";

const ROW_TYPES: PendingChoice["type"][] = ["skills", "expertise", "weaponMastery", "languages"];

const SPELLS_ICON = "/assets/icons/creator-steps/spells.svg";

// Icono y texto de cada elección en la barra de pasos y en su cabecera
function choiceLook(type: PendingChoice["type"]): { icon: LucideIcon | string; description?: string } {
  switch (type) {
    case "subclass": return { icon: "/assets/icons/creator-steps/Subclass.svg", description: "La especialidad de tu clase." };
    case "asi": return { icon: TrendingUp, description: "Mejora tus puntuaciones o elige una dote." };
    case "spells": return { icon: SPELLS_ICON, description: "Los conjuros que ganas en este nivel." };
    case "featSpells":
    case "bonusSpells":
    case "arcanum": return { icon: SPELLS_ICON };
    case "skills":
    case "expertise": return { icon: GraduationCap };
    case "weaponMastery": return { icon: Swords };
    case "languages": return { icon: Globe };
    case "feat": return { icon: Award };
    default: return { icon: Star };
  }
}
const uniq = <T,>(list: T[]) => [...new Set(list)];
const nameOf = (e: { nameEs: string | null; name: string }) => e.nameEs ?? e.name;
// Entrada ligera del listado como entrada completa, para `derive` (solo usa `data` y los nombres)
const asEntry = (o: EntryOption): CatalogEntry => ({
  ...o, description: "", descriptionEs: "", identifier: "", page: null, parent: null, foundry: null,
});

const noSubscribe = () => () => {};
function readDraft(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/* Asistente para subir de nivel. Se monta en el navegador para recuperar el borrador de localStorage antes del primer
   pintado; cada nivel tiene su propio borrador. */
export default function LevelUpWizard(props: Props) {
  const draftKey = draftKeyOf(props.characterId, props.sheet.levels.length + 1);
  const draft = useSyncExternalStore(noSubscribe, () => readDraft(draftKey), () => undefined);
  if (draft === undefined)
    return (
      <p className="flex items-center gap-2 text-muted">
        <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Cargando…
      </p>
    );
  return <Wizard key={draftKey} {...props} draftKey={draftKey} draft={draft} />;
}

function Wizard(props: Props & { draftKey: string; draft: string | null }) {
  const { sheet, characterId, draftKey } = props;
  const router = useRouter();
  const n = sheet.levels.length + 1;
  const top = useRef<HTMLDivElement>(null);

  // ---- personaje antes de subir ----
  const entries = useMemo(() => new Map(props.entries.map((e) => [refKey(e.ref), e])), [props.entries]);
  const derived = useMemo(() => derive(sheet, entries), [sheet, entries]);
  const summary = useMemo(() => summarizeClasses(sheet.levels), [sheet]);
  const scores = useMemo(
    () => Object.fromEntries(ABILITIES.map((a) => [a, derived.abilities[a].score])) as Record<Ability, number>,
    [derived],
  );

  // ---- clases: las suyas suben de nivel; las demás, con el requisito de multiclase ----
  const classChoices = useMemo((): ClassChoice[] => props.classes.flatMap((r) => {
    const e = entries.get(refKey(r));
    if (!e) return [];
    const owned = summary.find((s) => refKey(s.class.ref) === refKey(r));
    const ok = meetsMulticlass(sheet, derived, e, entries);
    return [{
      key: refKey(r), entry: e, nextLevel: (owned?.level ?? 0) + 1, blocked: ok.ok ? null : ok.reason,
      requirements: owned ? null : multiclassRequirementRows(e.data as ClassData, scores),
    }];
  }), [props.classes, entries, summary, sheet, derived, scores]);
  const lastClass = refKey(sheet.levels[sheet.levels.length - 1].class.ref);
  const defaultClass = (classChoices.find((c) => c.key === lastClass && !c.blocked) ?? classChoices.find((c) => !c.blocked))?.key ?? "";

  const [state, setState] = useState<LevelUpState>(() => parseDraft(props.draft, {
    classKey: defaultClass, subclassKey: "", values: {}, replaced: {}, featAbility: {}, featResist: {}, asi: {}, spells: {}, hp: null,
    step: "class",
  }));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [conflict, setConflict] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<HTMLElement | null>(null);

  // Borrador: se guarda en cada cambio (si el navegador no deja, se sigue sin borrador)
  useEffect(() => {
    try {
      localStorage.setItem(draftKey, JSON.stringify(state));
    } catch {
      // almacenamiento no disponible
    }
  }, [state, draftKey]);

  const choice = classChoices.find((c) => c.key === state.classKey && !c.blocked)
    ?? classChoices.find((c) => c.key === defaultClass) ?? null;

  // ---- lo que gana en la clase elegida ----
  const classEntry = choice?.entry ?? null;
  const classData = classEntry?.data as ClassData | undefined;
  const classLevel = choice?.nextLevel ?? 1;
  const owned = choice ? summary.find((s) => refKey(s.class.ref) === choice.key) : undefined;
  const subclassOptions = props.subclasses.map((r) => entries.get(refKey(r)))
    .filter((e): e is CatalogEntry => !!e?.parent && !!choice && refKey(e.parent) === choice.key);
  const chosenSub = !owned?.subclass && classLevel === classData?.subclassLevel
    ? subclassOptions.find((s) => refKey(s.ref) === state.subclassKey) ?? null
    : null;
  const subclassEntry = chosenSub ?? (owned?.subclass ? entries.get(refKey(owned.subclass.ref)) ?? null : null);

  const knownLanguages = classEntry
    ? knownLanguagesAt(sheet, Object.fromEntries(summary.map((s) => [bareName(s.class.ref.key), s.level])), classEntry.ref, classLevel)
    : [];
  const basePending = classEntry
    ? pendingChoices(sheet, classEntry.ref, classLevel, entries, {
      ...(chosenSub ? { subclass: chosenSub.ref } : {}), known: knownSpellRefs(derived.spells),
      languages: { pool: languagePool(props.languages), known: knownLanguages },
    })
    : [];
  // Conjuros de dotes e invocaciones (Pacto del tomo): los de las que elige ahora (hasta este nivel), los que dan más
  // en este nivel las que tenía y el cambio opcional de Iniciado en la magia (`count: 0` si no pide nada más)
  const featOf = (ref: Ref, name: string | null): FeatWithData => {
    const e = [...props.feats, ...props.optionalFeatures].find((f) => refKey(f.ref) === refKey(ref))
      ?? entries.get(refKey(ref));
    return { ref, name: name ?? (e ? nameOf(e) : nameFromKey(ref.key)), data: e?.data as FeatData | undefined };
  };
  const gainedFeats = [
    ...basePending.filter((p) => p.type === "asi").map((p) => state.asi[p.source])
      .flatMap((a) => (a?.mode === "feat" && a.feat ? [a.feat] : [])),
    ...basePending.filter((p) => p.type === "feat" || p.type === "optionalFeature")
      .flatMap((p) => (state.values[p.source] ?? []).slice(0, slotsFor(p, state)).filter(Boolean)),
  ].map((k) => featOf(refFromKey(k), null));
  const bgData = entries.get(refKey(sheet.background.ref))?.data as BackgroundData | undefined;
  const replacedNow = new Set(basePending
    .flatMap((p) => (p.optionalReplace && state.replaced[p.source] ? [state.replaced[p.source]] : [])));
  const ownedFeats = [...characterFeats(sheet, bgData), ...heldOptionalFeatures(sheet.levels)]
    .filter((f) => !replacedNow.has(refKey(f.ref))).map((f) => featOf(f.ref, f.name));
  // Las opciones de rasgo elegidas ahora pueden dar un truco más (Taumaturgo, Mago del Druida)
  const pending = [
    ...withBonusCantrips(basePending, basePending.filter((p) => p.type === "featureOption")
      .flatMap((p) => (state.values[p.source] ?? []).filter(Boolean).map((k) => refFromKey(k).key))),
    ...(classEntry ? levelFeatSpellPending(gainedFeats, ownedFeats, sheet.levels, n) : []),
  ];

  // Estado efectivo: la subclase solo si es de la clase elegida; los PG solo si son del dado de esta clase
  const hp = state.hp && classData && state.hp.die === classData.hitDie ? state.hp : null;
  const effective: LevelUpState = { ...state, subclassKey: chosenSub ? refKey(chosenSub.ref) : "", hp };
  const env: ChoiceEnv = { pending, state: effective, feats: props.feats, scores };

  // ---- descripciones de las dotes y rasgos opcionales elegidos (se piden al servidor) ----
  const lazyRefs = uniq([
    ...pending.filter((p) => p.type === "feat" || p.type === "optionalFeature").flatMap((p) => state.values[p.source] ?? []),
    ...Object.values(state.asi).map((a) => a.feat),
  ].filter((k) => k && !entries.has(k))).sort().map(refFromKey);
  const lazyKey = lazyRefs.map(refKey).join("\n");
  const [cacheRefs, setCacheRefs] = useState<{ key: string; refs: Ref[] }>({ key: "", refs: [] });
  if (lazyKey !== cacheRefs.key) setCacheRefs({ key: lazyKey, refs: lazyRefs });
  const cache = useCatalogEntries(cacheRefs.refs, { characterId: props.characterId });
  const entry = (r: Ref): CatalogEntry | null | undefined => {
    const k = refKey(r);
    if (entries.has(k)) return entries.get(k);
    return k in cache ? cache[k] : lazyRefs.some((x) => refKey(x) === k) ? undefined : null;
  };

  // ---- opciones de las elecciones ----
  const gained = classLevel === 1 ? classData?.multiclass?.proficiencies : null;
  const heldFeats = derived.features.filter((g) => g.source === "feat").flatMap((g) => g.features.map((f) => f.ref.key));
  const prerequisites = {
    level: n,
    abilities: scores,
    armor: uniq([...derived.armor, ...(gained?.armor ?? [])]),
    spellcasting: [...summary.map((s) => entries.get(refKey(s.class.ref))?.data as ClassData | undefined), classData]
      .some((d) => !!d?.spellcasting),
  };
  const featBlocked = (f: EntryOption) => {
    const d = f.data as FeatData | null;
    if (!d?.repeatable && heldFeats.includes(f.ref.key)) return "ya la tienes";
    return meetsFeatPrerequisite(d?.prerequisite, prerequisites) ? null : "no cumples los requisitos";
  };
  const held = useMemo(() => heldPicks(sheet.levels), [sheet]);
  const ctx: ChoiceCtx = {
    pending,
    values: state.values,
    entry,
    takenSkills: derived.skills.filter((s) => s.proficiency > 0).map((s) => s.id),
    expertSkills: derived.skills.filter((s) => s.proficiency === 2).map((s) => s.id),
    feats: props.feats,
    optionalFeatures: props.optionalFeatures,
    weapons: props.weapons,
    weaponProficiencies: uniq([...derived.weapons, ...(gained?.weapons ?? [])]),
    classLevel,
    held,
    masteries: currentMasteries(sheet).map(refKey),
    languages: props.languages,
    knownLanguages,
    featBlocked,
  };
  // Dotes generales para la mejora de característica: sin la propia mejora, con requisitos y sin las que ya tiene
  const generalFeats = props.feats.filter((f) => (f.data as FeatData | null)?.category === "general"
    && !f.ref.key.startsWith("feat:ability score improvement|") && !featBlocked(f));

  // ---- PG: máximo antes y después con lo elegido ----
  const preview = (() => {
    if (!hp || !classEntry) return null;
    const level: LevelEntry = {
      n, class: { ref: classEntry.ref, name: nameOf(classEntry) }, classLevel,
      hp: { method: hp.method, value: hp.value }, choices: buildChoices(env),
    };
    const withFeats = new Map(entries);
    for (const f of props.feats) if (!withFeats.has(refKey(f.ref))) withFeats.set(refKey(f.ref), asEntry(f));
    if (chosenSub) withFeats.set(refKey(chosenSub.ref), chosenSub);
    const after = derive({ ...sheet, levels: [...sheet.levels, level] }, withFeats);
    return { before: derived.hp.max, after: after.hp.max, conMod: after.abilities.con.mod };
  })();

  // ---- Antes → después (LVL-05): competencia y espacios de conjuro con el nivel nuevo. Mientras no se eligen los PG se
  // proyecta con la media del dado, solo para estas filas (los PG se muestran aparte como «por elegir»). ----
  const projected = (() => {
    if (!classEntry || !classData) return null;
    const pick = hp ?? { method: "average" as const, value: Math.floor(classData.hitDie / 2) + 1 };
    const level: LevelEntry = {
      n, class: { ref: classEntry.ref, name: nameOf(classEntry) }, classLevel,
      hp: { method: pick.method, value: pick.value }, choices: buildChoices(env),
    };
    const withSub = new Map(entries);
    if (chosenSub) withSub.set(refKey(chosenSub.ref), chosenSub);
    return derive({ ...sheet, levels: [...sheet.levels, level] }, withSub);
  })();
  const comparison: CompareRow[] = projected ? [
    { label: "Bonificador por competencia", before: `+${derived.proficiencyBonus}`, after: `+${projected.proficiencyBonus}` },
    { label: "Espacios de conjuro", before: slotsText(derived.spells.slots), after: slotsText(projected.spells.slots) },
  ].filter((r) => r.label !== "Espacios de conjuro" || r.before !== "—" || r.after !== "—") : [];

  // ---- pasos ----
  const steps: Step[] = [
    { id: "class", label: "Clase", title: "Clase" },
    { id: "features", label: "Rasgos", title: "Rasgos de clase" },
    ...pending.map((p) => ({
      id: p.type === "subclass" ? "subclass" : `choice:${p.type}:${p.source}`, label: stepShortLabel(p), title: stepTitle(p), p,
    })),
    { id: "hp", label: "PG", title: "Puntos de golpe máximos" },
    { id: "confirm", label: "Confirmar", title: `Revisa la subida a nivel ${n}` },
  ];
  // Las elecciones que no piden nada nuevo (solo permiten sustituir algo) son opcionales
  const optionalOf = (s: Step) => !!s.p && s.p.count === 0;
  const missingOf = (s: Step): string | null => {
    if (s.id === "class") return choice ? null : "elegir una clase";
    if (s.id === "hp") return hp ? null : "elegir cómo ganar los puntos de golpe";
    return s.p ? missingChoice(s.p, env) : null;
  };
  const firstMissing = steps.findIndex((s) => missingOf(s));
  const wanted = Math.max(0, steps.findIndex((s) => s.id === state.step));
  const index = firstMissing >= 0 ? Math.min(wanted, firstMissing) : wanted;
  const step = steps[index];
  const missing = missingOf(step);
  const isLast = index === steps.length - 1;

  // Listas de conjuros, bajo demanda: las del paso de conjuros al llegar a él (y en el resumen, las de todos, para los
  // nombres); las ya cargadas se conservan
  const stepLists = (s: Step) => (s.p ? pendingSpellLists(s.p) : []);
  const { spells, status: spellStatus, retry: retrySpells } = useSpellLists(
    { characterId },
    step.id === "confirm" ? steps.flatMap(stepLists) : stepLists(step),
  );

  const update = (patch: Partial<LevelUpState>) => {
    setState((s) => ({ ...s, ...patch }));
    setErrors([]);
  };
  // Al cambiar de paso, la barra de progreso queda a la vista y el foco pasa al título (sin abrir ningún desplegable)
  const go = (i: number) => {
    flushSync(() => update({ step: steps[i].id }));
    top.current?.scrollIntoView();
    document.getElementById(`${STEP_ID}-title`)?.focus({ preventScroll: true });
  };

  // Los pasos como los pinta la barra: los ya pasados, completos; tras la primera elección sin hacer, bloqueados
  const stepLook = (s: Step): Pick<CreatorStep, "icon" | "description"> => {
    if (s.id === "class") return { icon: "/assets/icons/creator-steps/class.svg", description: "Elige en qué clase ganas el nivel." };
    if (s.id === "features") return { icon: "/assets/icons/creator-steps/features.svg" };
    if (s.id === "hp") return { icon: "/assets/icons/creator-steps/HP.svg", description: "Cuánto aumentan tus puntos de golpe máximos." };
    if (s.id === "confirm") return { icon: "/assets/icons/creator-steps/confirm.svg", description: `Revisa todo lo que ganas en el nivel ${n}. Al confirmar se guarda en la ficha.` };
    return s.p ? choiceLook(s.p.type) : { icon: Star };
  };
  const barSteps: CreatorStep[] = steps.map((s, i) => ({
    ...stepLook(s),
    id: s.id,
    label: s.label,
    title: s.title,
    pending: optionalOf(s) && !missingOf(s) ? null : !!missingOf(s),
    seen: i < index,
    locked: firstMissing >= 0 && i > firstMissing,
  }));

  // ---- conjuros: los que ya tiene la clase (en el Mago, su libro con los copiados) ----
  const heldSpells = (p: PendingChoice) => {
    if (!p.spells) return { cantrips: [], spells: [] };
    const held = chosenSpells(sheet, p.spells.class);
    return p.spells.mode === "spellbook" ? { ...held, spells: [...held.spells, ...sheet.spellbookExtra] } : held;
  };
  // Los que ya tiene por otras vías (como en el servidor, `validateLevel`): siempre preparados de esta clase o su
  // subclase (también los que da este nivel), especie, legado y dotes; los de otra clase sí se pueden aprender
  const grantedSpells = [
    ...derived.spells.blocks
      .filter((b) => [classEntry?.ref, subclassEntry?.ref].some((r) => r && refKey(r) === refKey(b.class)))
      .flatMap((b) => b.always.map((a) => a.spell.ref)),
    ...derived.spells.other.map((o) => o.spell.ref),
    ...[...(classData?.spells ?? []), ...((subclassEntry?.data as SubclassData | undefined)?.spells ?? [])]
      .filter((g) => g.level <= classLevel).map((g) => g.ref),
  ].map(refKey);
  // Y lo que se elige en este nivel en la clase o en una dote: un mismo conjuro no se elige en dos sitios
  const levelPicks = pending.filter((p) => p.type === "spells" || p.type === "featSpells").map((p) => {
    const v = state.spells[p.source];
    return {
      source: p.source, label: p.type === "spells" ? "la clase" : featNameOfLabel(p.label),
      keys: v ? [...v.cantrips, ...v.spells, ...(v.free ?? []), v.replace.in, v.replaceCantrip.in].filter(Boolean) : [],
    };
  });
  const grantedFor = (source: string): GrantedSpell[] => crossSourceGranted(grantedSpells, levelPicks, source);
  const spellNames = useMemo(() => new Map(spells.map((s) => [refKey(s.ref), nameOf(s)])), [spells]);
  const featSpellsHeld = useMemo(() => chosenFeatSpells(sheet.levels), [sheet]);
  // Arcano místico y conjuros de rasgos: los que ya da la elección, el libro de la clase con lo elegido en este nivel
  // (Conjuros distintivos) y los que ya tiene (no se repiten)
  const bonusContext = (p: PendingChoice) => {
    const cls = p.bonusSpells?.class ?? classEntry?.ref;
    if (!cls) return { held: [], spellbook: [], taken: [] };
    const held = p.type === "arcanum" ? heldArcana(sheet.levels, cls) : (heldBonusSpells(sheet.levels, cls).get(p.source) ?? []);
    const levelPick = state.spells[spellsSource(cls)];
    const levelSpells = levelPick ? [...levelPick.cantrips, ...levelPick.spells, ...(levelPick.free ?? [])] : [];
    const book = [...chosenSpells(sheet, cls).spells, ...sheet.spellbookExtra].map((s) => refKey(s.ref));
    return {
      held,
      spellbook: [...book, ...(levelPick?.spells ?? []), ...(levelPick?.free ?? [])],
      taken: [...knownSpellRefs(derived.spells).map(refKey), ...grantedSpells, ...levelSpells],
    };
  };

  // ---- resumen ----
  const keyLabel = (k: string): string => {
    const spell = spellNames.get(k);
    if (spell) return spell;
    if (k.startsWith("builtin:")) return FEATURE_OPTION_LABELS[k.slice(8)] ?? k.slice(8);
    const lang = props.languages.find((x) => refKey(x.ref) === k);
    if (lang) return nameOf(lang);
    const w = props.weapons.find((x) => refKey(x.ref) === k);
    if (w) return masteryLabel(nameOf(w), (w.data as ItemData).weapon?.mastery);
    const listed = [...props.feats, ...props.optionalFeatures].find((x) => refKey(x.ref) === k) ?? entries.get(k);
    return listed ? nameOf(listed) : nameFromKey(refFromKey(k).key);
  };
  const summaryRows = (): { label: string; value: string }[] => {
    const rows: { label: string; value: string }[] = [];
    for (const p of pending) {
      let value = "";
      if (p.type === "subclass") value = chosenSub ? nameOf(chosenSub) : "";
      else if (p.type === "asi") {
        const a = state.asi[p.source] ?? emptyAsi();
        value = a.mode === "abilities"
          ? Object.entries(a.abilities).filter(([, v]) => v).map(([k, v]) => `${ABILITY_NAMES[k as Ability]} +${v}`).join(", ")
          : a.feat ? `${keyLabel(a.feat)}${a.ability ? ` (${ABILITY_NAMES[a.ability]} +1)` : ""}` : "";
      } else if (p.type === "featSpells") {
        const c = buildChoices({ ...env, pending: [p] })[0];
        const v = c?.type === "featSpells" ? c.value : null;
        value = [
          ...(v ? [...v.cantrips, ...v.spells].map((x) => keyLabel(refKey(x.ref))) : []),
          ...(v?.replace ? [`${keyLabel(refKey(v.replace.in.ref))} sustituye a ${keyLabel(refKey(v.replace.out.ref))}`] : []),
          ...(v?.ability ? [`(${ABILITY_NAMES[v.ability]})`] : []),
        ].join(", ") || "Sin cambios";
      } else if (p.type === "arcanum" || p.type === "bonusSpells") {
        const c = buildChoices({ ...env, pending: [p] })[0];
        const v = c?.type === "arcanum" ? { spells: c.value ? [c.value] : [], replace: c.replace }
          : c?.type === "bonusSpells" ? c.value : null;
        value = [
          ...(v ? v.spells.map((x) => keyLabel(refKey(x.ref))) : []),
          ...(v?.replace ? [`${keyLabel(refKey(v.replace.in.ref))} sustituye a ${keyLabel(refKey(v.replace.out.ref))}`] : []),
        ].join(", ") || "Sin cambios";
      } else if (p.type === "spells") {
        // Aprendidos y sustituidos, en filas aparte
        const c = buildChoices({ ...env, pending: [p] })[0];
        const v = c?.type === "spells" ? c.value : null;
        const swaps = [v?.replaceCantrip, v?.replace].filter((x) => !!x)
          .map((x) => `${keyLabel(refKey(x.in.ref))} en lugar de ${keyLabel(refKey(x.out.ref))}`);
        const free = (v?.free ?? []).map((x) => `${keyLabel(refKey(x.ref))} (gratis)`);
        const learned = [...(v ? [...v.cantrips, ...v.spells].map((x) => keyLabel(refKey(x.ref))) : []), ...free];
        if (learned.length || !swaps.length) rows.push({ label: `${p.label} aprendidos`, value: learned.join(", ") || "Ninguno" });
        if (swaps.length) rows.push({ label: `${p.label} sustituidos`, value: swaps.join(", ") });
        continue;
      } else {
        const picked = (state.values[p.source] ?? []).slice(0, slotsFor(p, effective)).filter(Boolean);
        value = picked.map((k) => (p.type === "skills" || p.type === "expertise" ? skillName(k) : keyLabel(k))).join(", ");
        if (p.optionalReplace && state.replaced[p.source]) value += ` (sustituye a ${keyLabel(state.replaced[p.source])})`;
        if (!picked.length && p.count === 0) value = "Sin cambios";
      }
      rows.push({ label: stepTitle(p), value });
    }
    return rows;
  };

  // ---- rasgos nuevos (de la clase y de la subclase), con la elección que piden ----
  const featureRow = (r: Ref): FeatureRow => {
    const p = featureChoiceOf(r.key, pending);
    return { ref: r, ...(p ? { choice: stepShortLabel(p) } : {}) };
  };
  const classFeatures = (classData?.features ?? []).filter((f) => f.level === classLevel).map((f) => featureRow(f.ref));
  const subclassFeatures = subclassEntry
    ? (subclassEntry.data as SubclassData).features.filter((f) => f.level === classLevel).map((f) => featureRow(f.ref))
    : [];
  const gainedFeatures = [...classFeatures, ...subclassFeatures];

  // ---- resumen lateral: estado de cada elección y avance ----
  const countDetail = (p: PendingChoice): string | undefined => {
    if (p.count === 0) return undefined;
    if (p.type === "spells" || p.type === "featSpells") {
      const v = state.spells[p.source];
      const need = (p.spells?.cantrips ?? 0) + (p.spells?.spells ?? 0);
      if (!need) return undefined;
      const have = Math.min(v?.cantrips.length ?? 0, p.spells?.cantrips ?? 0) + Math.min(v?.spells.length ?? 0, p.spells?.spells ?? 0);
      return `${have}/${need}`;
    }
    if (["skills", "expertise", "weaponMastery", "languages", "feat", "optionalFeature"].includes(p.type) && p.count > 1) {
      return `${Math.min((state.values[p.source] ?? []).filter(Boolean).length, p.count)}/${p.count}`;
    }
    return undefined;
  };
  const summaryChoices: SummaryChoice[] = steps.flatMap((s, i) => {
    if (!s.p) return [];
    const bar = barSteps[i];
    const look: SummaryChoice["state"] = bar.locked ? "locked" : bar.pending === null ? "optional" : bar.pending ? "pending" : "done";
    return [{ id: s.id, label: s.label, state: look, detail: countDetail(s.p) }];
  });
  const required = steps.filter((s) => s.id !== "features" && s.id !== "confirm" && !optionalOf(s));
  const progress = { done: required.filter((s) => !missingOf(s)).length, total: required.length };
  // Ha empezado si ya ha pasado del primer paso o ha elegido los PG: al salir se le explica qué pasa con eso
  const started = index > 0 || !!state.hp;
  const rolledHp = state.hp?.method === "roll" ? state.hp : null;

  async function confirm() {
    if (!classEntry || !hp || firstMissing >= 0) return;
    setSaving(true);
    setErrors([]);
    setConflict(null);
    try {
      const res = await fetch(`/api/characters/${characterId}/levels`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedLevel: n,
          class: { ref: classEntry.ref },
          choices: buildChoices(env),
          hp: { method: hp.method, value: hp.value, ...(hp.token ? { token: hp.token } : {}) },
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok) {
        try {
          localStorage.removeItem(draftKey);
        } catch {
          // almacenamiento no disponible
        }
        router.push(`/characters/${characterId}?saved=level`);
        router.refresh();
        return;
      }
      if (res.status === 409) setConflict(data?.error ?? LEVEL_CHANGED);
      else if (data?.errors) setErrors(uniq(Object.values(data.errors as Record<string, string>)));
      else setErrors([data?.error ?? `El servidor ha respondido con un error (${res.status}).`]);
    } catch {
      setErrors(["No se pudo conectar con el servidor."]);
    }
    setSaving(false);
  }

  // ---- contenido del paso ----
  function content() {
    if (step.id === "class") {
      return (
        <ClassStep
          options={classChoices}
          value={choice?.key ?? ""}
          onChange={(classKey) => update({ classKey })}
        />
      );
    }
    if (!classEntry || !classData) return null;
    const className = nameOf(classEntry);
    if (step.id === "features") {
      return (
        <FeaturesStep
          level={n}
          classLevel={classLevel}
          className={className}
          features={classFeatures}
          subclass={subclassEntry && !chosenSub ? { name: nameOf(subclassEntry), features: subclassFeatures } : null}
          entry={entry}
        />
      );
    }
    if (step.id === "subclass" && step.p) {
      return (
        <SubclassStep
          label={step.p.label}
          className={className}
          classLevel={classLevel}
          options={subclassOptions}
          value={effective.subclassKey}
          onChange={(subclassKey) => update({ subclassKey })}
          entry={entry}
        />
      );
    }
    if (step.id === "hp") {
      return (
        <HpStep
          characterId={characterId}
          die={classData.hitDie}
          value={hp}
          onChange={(v) => update({ hp: v })}
          conMod={preview?.conMod ?? derived.abilities.con.mod}
          preview={preview}
          currentHp={sheet.hp.current}
        />
      );
    }
    if (step.id === "confirm") {
      const conMod = preview?.conMod ?? derived.abilities.con.mod;
      const extra = hp && preview ? preview.after - preview.before - hp.value - conMod : 0;
      const sign = (m: number) => (m >= 0 ? `+ ${m}` : `− ${-m}`);
      return (
        <ConfirmStep
          level={{ from: n - 1, to: n }}
          classLine={classLevel > 1 ? `${className} ${classLevel - 1} → ${classLevel}` : `${className} 1 (nueva clase)`}
          hp={hp && preview ? {
            before: preview.before,
            after: preview.after,
            origin: `${hp.method === "roll" ? "tirada" : "media"} de ${hp.value} ${sign(conMod)} de Constitución${extra ? ` ${sign(extra)} de otros rasgos` : ""}`,
            current: hpCurrentChange(sheet.hp.current, preview.before, preview.after).text,
          } : null}
          features={{ rows: gainedFeatures, entry }}
          rows={summaryRows()}
          errors={errors}
          conflict={conflict}
        />
      );
    }
    const p = step.p;
    if (!p) return null;
    const lists = spellStatus(stepLists(step));
    if (lists !== "ready") return <SpellListsStatus error={lists === "error"} onRetry={retrySpells} />;
    const setValues = (v: string[]) => update({ values: { ...state.values, [p.source]: v } });
    if (p.type === "asi") {
      return (
        <AsiStep
          value={state.asi[p.source] ?? emptyAsi()}
          onChange={(v) => update({ asi: { ...state.asi, [p.source]: v } })}
          scores={scores}
          feats={generalFeats}
          entry={entry}
        />
      );
    }
    if (p.type === "featSpells") {
      return (
        <FeatSpellsStep
          id={`feat-spells-${n}`}
          p={p}
          spells={spells}
          granted={grantedFor(p.source)}
          held={p.featSpells ? (featSpellsHeld.get(refKey(p.featSpells.feat)) ?? []) : []}
          value={state.spells[p.source] ?? emptySpellPick()}
          onChange={(v) => update({ spells: { ...state.spells, [p.source]: v } })}
          ability={state.featAbility[p.source] ?? ""}
          onAbility={(a) => update({ featAbility: { ...state.featAbility, [p.source]: a } })}
          characterId={characterId}
          campaignId={props.campaignId}
        />
      );
    }
    if (p.type === "arcanum" || p.type === "bonusSpells") {
      return (
        <BonusSpellsStep
          id={`bonus-spells-${n}`}
          p={p}
          spells={spells}
          {...bonusContext(p)}
          value={state.spells[p.source] ?? emptySpellPick()}
          onChange={(v) => update({ spells: { ...state.spells, [p.source]: v } })}
          characterId={characterId}
          campaignId={props.campaignId}
        />
      );
    }
    if (p.type === "spells" && p.spells) {
      const caster = entries.get(refKey(p.spells.class));
      return (
        <SpellsStep
          id={`spells-${n}`}
          casterName={caster ? nameOf(caster) : className}
          mode={p.spells.mode}
          listId={p.spells.list}
          maxLevel={p.spells.maxLevel}
          pending={p}
          spells={spells}
          held={heldSpells(p)}
          granted={grantedFor(p.source)}
          value={state.spells[p.source] ?? emptySpellPick()}
          onChange={(v) => update({ spells: { ...state.spells, [p.source]: v } })}
          characterId={characterId}
          campaignId={props.campaignId}
        />
      );
    }
    if (ROW_TYPES.includes(p.type)) {
      const have = p.type === "expertise"
        ? derived.skills.filter((s) => s.proficiency === 2).map((s) => skillName(s.id))
        : p.type === "skills" ? derived.skills.filter((s) => s.proficiency > 0).map((s) => skillName(s.id)) : [];
      const hint = have.length ? `${p.type === "expertise" ? "Ya tienes pericia en" : "Ya tienes"}: ${have.join(", ")}.` : undefined;
      return <ChoiceRowsStep p={p} ctx={ctx} onChange={setValues} hint={hint} />;
    }
    return (
      <PickStep
        p={p}
        ctx={ctx}
        slots={slotsFor(p, effective)}
        onChange={setValues}
        held={held.get(p.source) ?? []}
        replaced={state.replaced[p.source] ?? ""}
        onReplace={(k) => update({ replaced: { ...state.replaced, [p.source]: k } })}
        featAbility={(k) => state.featAbility[featAbilityKey(p.source, k)]}
        onFeatAbility={(k, a) => update({ featAbility: { ...state.featAbility, [featAbilityKey(p.source, k)]: a } })}
        featResist={(k) => state.featResist[featAbilityKey(p.source, k)]}
        onFeatResist={(k, v) => update({ featResist: { ...state.featResist, [featAbilityKey(p.source, k)]: v } })}
        scores={scores}
      />
    );
  }

  const classHref = classEntry ? props.classHrefs[refKey(classEntry.ref)] ?? "" : "";
  const panel = (collapsible: boolean) => classEntry && (
    <ClassCard
      classEntry={classEntry}
      classLevel={classLevel}
      level={n}
      hp={{ before: derived.hp.max, after: preview?.after ?? null, die: classData?.hitDie }}
      comparison={comparison}
      features={gainedFeatures.map((f) => f.ref)}
      entry={entry}
      choices={summaryChoices}
      progress={progress}
      onGo={(id) => go(steps.findIndex((s) => s.id === id))}
      classHref={classHref}
      collapsible={collapsible}
    />
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-extrabold text-fg">Subir de nivel</h1>
          <p className="text-muted">{props.characterName} · Nivel {n - 1} → {n}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {n - 1 >= 2 && <DeleteLevel characterId={characterId} level={n - 1} />}
          <Link
            href={`/characters/${characterId}`}
            onClick={(e) => {
              if (!started || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
              e.preventDefault();
              setLeaving(e.currentTarget);
            }}
            className="flex items-center gap-1 text-sm text-muted hover:text-fg"
          >
            <ChevronLeft size={16} aria-hidden="true" /> Volver
          </Link>
        </div>
      </header>

      <div ref={top} className="scroll-mt-24">
        <CreatorStepper steps={barSteps} current={step.id} onGo={(id) => go(steps.findIndex((s) => s.id === id))} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="lg:hidden">{panel(true)}</div>

        <div className="min-w-0 space-y-6">
          <StepSection key={step.id} step={{ ...barSteps[index], id: STEP_ID }} number={index + 1} total={steps.length} active>
            {content()}
          </StepSection>

          {/* Pegada abajo como en el creador: con la lista de multiclase, «Siguiente» quedaba a ~1.800 px (auditoría UI/UX
              30-11, LVL-04). El margen derecho deja sitio al botón flotante del asistente en móvil */}
          <div className="sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-strong bg-panel p-3 pr-16 shadow-overlay sm:p-4 sm:pr-16 md:pr-4">
            {index > 0 ? (
              <button type="button" onClick={() => go(index - 1)} disabled={saving} className={secondaryButton}>
                <ChevronLeft size={16} aria-hidden="true" /> Anterior
              </button>
            ) : <span />}
            <div className="flex flex-wrap items-center justify-end gap-3">
              {missing && <p className="text-sm text-muted" role="status">Falta: {missing}</p>}
              {isLast ? (
                <button type="button" onClick={confirm} disabled={saving || firstMissing >= 0 || !!conflict} className={primaryButton}>
                  {saving && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
                  Confirmar subida a nivel {n}
                </button>
              ) : (
                <button type="button" onClick={() => go(index + 1)} disabled={!!missing} className={primaryButton}>
                  Siguiente <ChevronRight size={16} aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {classEntry && (
          <aside className="hidden lg:sticky lg:top-24 lg:block lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto">
            {panel(false)}
          </aside>
        )}
      </div>

      {leaving && (
        <Dialog title="¿Salir sin subir de nivel?" opener={leaving} onClose={() => setLeaving(null)}>
          <div className="mb-5 space-y-2 text-sm text-muted">
            <p>No se ha guardado nada en la ficha: la subida solo se aplica al confirmar.</p>
            <p>
              Lo que has elegido se queda como borrador en este navegador y lo recuperarás al volver. En otro navegador o
              dispositivo empezarás de cero.
            </p>
            {rolledHp && (
              <p className="text-fg">
                Tu tirada de PG ({rolledHp.value}) queda fijada: si vuelves, aunque sea desde otro dispositivo, el dado dará el
                mismo resultado.
              </p>
            )}
          </div>
          <div className="flex flex-wrap justify-end gap-3">
            <button type="button" data-autofocus onClick={() => setLeaving(null)} className={secondaryButton}>
              Seguir subiendo de nivel
            </button>
            <Link href={`/characters/${characterId}`} className={primaryButton}>
              Salir a la ficha
            </Link>
          </div>
        </Dialog>
      )}
    </div>
  );
}
