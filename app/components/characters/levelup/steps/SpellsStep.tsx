"use client";

import { useMemo, useRef, useState } from "react";
import { Check, ChevronDown, X } from "lucide-react";
import type { SpellOption } from "@/lib/rules/catalog/types";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { spellListName } from "@/lib/rules/dnd2024/sheet/labels";
import type { PendingChoice } from "@/lib/rules/dnd2024/levels/pendingChoices";
import type { Named } from "@/lib/rules/dnd2024/sheet/sheet";
import { EMPTY_SPELL_FILTER, matchesSpellFilter, type SpellFilter } from "@/lib/rules/dnd2024/spells/spellFilters";
import { classSpellOptions, pickableMaxLevel, type SpellPick, type SwapPick } from "@/lib/rules/dnd2024/spells/spellPicks";
import { spellSchoolName } from "@/lib/rules/dnd2024/spells/spellTextClient";
import { initialSpellTab, inSpellTab, spellTabs, type SpellTabId } from "@/lib/rules/dnd2024/spells/spellTabs";
import type { Ref, SpellcastingMode } from "@/lib/rules/types";
import { field, labelClass } from "@/app/components/ui/formStyles";
import type { GrantedSpell } from "@/lib/rules/dnd2024/spells/grantedSpells";
import SpellDialog from "../../spells/SpellDialog";
import SpellFilters from "../../spells/SpellFilters";
import SpellSwap from "../../spells/SpellSwap";
import SpellList, { type SpellOpener, type SpellRowItem } from "../../spells/SpellList";

type Props = {
  /** Prefijo de los ids. */
  id: string;
  casterName: string;
  mode: SpellcastingMode;
  /** Lista de conjuros de la clase (`SpellData.classes`). */
  listId: string;
  /** En lugar de la lista de la clase, los que acepta (conjuros de una dote) y el título de la lista. */
  accepts?: { test: (s: SpellOption) => boolean; title: string };
  maxLevel: number;
  /** Elección de conjuros del nivel; sin ella (clase sin elección en este nivel), solo se muestran los que ya tiene. */
  pending: PendingChoice | null;
  /** Conjuros de los libros (se filtran por la lista de la clase). */
  spells: SpellOption[];
  /** Trucos y conjuros que ya tiene (aprendidos o su libro): marcados e inactivos, y de ahí sale el que se sustituye. */
  held: { cantrips: Named[]; spells: Named[] };
  /** Conjuros que ya tiene por otras vías (siempre preparados, especie, legado, dotes; `libro:clave`): no se eligen. */
  granted?: GrantedSpell[];
  value: SpellPick;
  onChange: (value: SpellPick) => void;
  /** Para pedir la ficha de un conjuro: con personaje, sus libros; sin él, los de la campaña. */
  characterId: string | null;
  campaignId: string | null;
};

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const levels = (max: number) => (max <= 1 ? "de nivel 1" : `de nivel 1–${max}`);
const nameOf = (s: SpellOption) => s.nameEs ?? s.name;
const byLevelAndName = (a: SpellOption, b: SpellOption) => a.data.level - b.data.level || nameOf(a).localeCompare(nameOf(b), "es");

// Lo que queda por elegir, con su barra: verde al completarlo
function Counter({ label, done, value, n, of }: { label: string; done: boolean; value: string; n: number; of: number }) {
  return (
    <li className="min-w-44 flex-1">
      <p className="mb-1 flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 font-semibold text-fg">
          {done && <Check size={14} strokeWidth={3} aria-hidden="true" className="text-success" />}
          {label}
        </span>
        <span className={`font-heading font-bold ${done ? "text-success" : "text-fg"}`}>{value}</span>
      </p>
      <span aria-hidden="true" className="block h-1.5 overflow-hidden rounded-full bg-surface">
        <span className={`block h-full rounded-full transition-[width] duration-300 ${done ? "bg-success" : "bg-brand"}`} style={{ width: `${of ? Math.min(100, (n / of) * 100) : 0}%` }} />
      </span>
    </li>
  );
}

// Contador dentro de una pestaña: el nombre de la vista, lo elegido (verde al completarlo) y su barra. Sin nada que elegir
// en la vista (solo se consulta o se sustituye), solo el nombre
function TabCounter({ label, short, done, n, of }: { label: string; short: string; done: boolean; n: number; of: number }) {
  return (
    <span className="block">
      <span className="flex items-center justify-between gap-2 text-sm">
        <span className="flex min-w-0 items-center gap-1.5 font-semibold text-fg">
          {of > 0 && done && <Check size={14} strokeWidth={3} aria-hidden="true" className="shrink-0 text-success" />}
          <span className="truncate sm:hidden">{short}</span>
          <span className="hidden truncate sm:inline">{label}</span>
        </span>
        {of > 0 && (
          <span className={`shrink-0 font-heading font-bold ${done ? "text-success" : "text-fg"}`}>
            {n}/{of}<span className="sr-only"> elegidos</span>
          </span>
        )}
      </span>
      {of > 0 && (
        <span aria-hidden="true" className="mt-1 block h-1 overflow-hidden rounded-full bg-surface">
          <span className={`block h-full rounded-full transition-[width] duration-300 ${done ? "bg-success" : "bg-brand"}`} style={{ width: `${Math.min(100, (n / of) * 100)}%` }} />
        </span>
      )}
    </span>
  );
}

/* Elección de conjuros al subir de nivel y al crear el personaje (spec de conjuros §4.2 y §4.3): la lista de la clase
   con filtros en modo selección («Elige 1 truco», «Elige 2 conjuros de nivel 1–2»), las sustituciones opcionales de un
   truco y de un conjuro aprendido. Con Secretos mágicos, los conjuros (no los trucos) también de otras listas, con un
   filtro por lista; con el Sabio de la escuela, las entradas gratis de su escuela aparte. */
export default function SpellsStep(props: Props) {
  const { id, mode, maxLevel, pending, held, value, onChange } = props;
  const [filter, setFilter] = useState<SpellFilter>(EMPTY_SPELL_FILTER);
  const [listFilter, setListFilter] = useState("");
  const opener = useRef<HTMLElement | null>(null);

  const byKey = useMemo(() => new Map(props.spells.map((s) => [refKey(s.ref), s])), [props.spells]);
  const accepts = props.accepts?.test;
  // Secretos mágicos: los conjuros de nivel 1 o más, de cualquiera de sus listas
  const extraLists = pending?.spells?.lists;
  // La lista y sus filtros llegan solo al nivel que se puede marcar (solo trucos si no se elige ningún conjuro)
  const listMax = pickableMaxLevel({
    maxLevel,
    spells: pending?.spells?.spells ?? 0,
    free: !!pending?.spells?.free,
    replaceSpell: !!pending?.optionalReplace && mode === "levelUp" && held.spells.length > 0,
  });
  const list = useMemo(
    () => classSpellOptions(props.spells, { listId: props.listId, maxLevel: listMax, extraLists, accepts }),
    [props.spells, props.listId, listMax, accepts, extraLists],
  );
  const tags = useMemo(() => [...new Set(list.flatMap((s) => s.data.tags))].sort((a, b) => a.localeCompare(b, "es")), [list]);

  const counts = pending?.spells ?? { cantrips: 0, spells: 0 };
  const picked = { cantrips: value.cantrips.slice(0, counts.cantrips), spells: value.spells.slice(0, counts.spells) };
  // Sabio de la escuela: entradas gratis de su escuela (de 0 a `count`)
  const free = pending?.spells?.free;
  const freePicked = free ? (value.free ?? []).slice(0, free.count) : [];
  const granted = new Map((props.granted ?? []).map((g) => [g.key, g.label]));
  const heldKeys = new Set([...held.cantrips, ...held.spells].map((h) => refKey(h.ref)).concat([...granted.keys()]));
  // De dónde viene lo que ya tiene: otra vía («Ya lo tienes») u otra elección («Ya lo eliges con la clase»)
  const grantedText = (key: string) => (granted.get(key) ? `Ya lo eliges con ${granted.get(key)}` : "Ya lo tienes");
  const heldLabel = (s: SpellOption) => (granted.has(refKey(s.ref)) ? grantedText(refKey(s.ref))
    : mode === "spellbook" && s.data.level > 0 ? "Ya está en tu libro" : "Ya lo conoces");
  const swapIns = [value.replace.in, value.replaceCantrip.in].filter(Boolean);
  const freeSet = new Set(freePicked);

  function toggle(kind: "cantrips" | "spells", key: string) {
    const current = picked[kind];
    const next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    onChange({ ...value, [kind]: next });
  }

  // Casilla de aprender (trucos y conjuros nuevos o entradas del libro)
  function learnCheck(s: SpellOption): SpellRowItem["check"] {
    const key = refKey(s.ref);
    const cantrip = s.data.level === 0;
    const count = cantrip ? counts.cantrips : counts.spells;
    if (count === 0) return undefined;
    const kind = cantrip ? "cantrips" : "spells";
    const checked = picked[kind].includes(key);
    const isHeld = heldKeys.has(key);
    const reason = isHeld && !checked ? heldLabel(s)
      : swapIns.includes(key) ? "Ya lo eliges como sustituto"
      : freeSet.has(key) ? "Ya lo eliges gratis"
      : !checked && picked[kind].length >= count ? `Ya has elegido ${count}. Desmarca uno para elegir otro`
      : undefined;
    return {
      checked: checked || isHeld, disabled: !!reason, reason,
      label: `${checked ? "Quitar" : "Elegir"} ${nameOf(s)}`,
      onChange: () => toggle(kind, key),
    };
  }
  const item = (s: SpellOption, check: SpellRowItem["check"]): SpellRowItem => ({
    ref: s.ref, name: nameOf(s), spell: s, check,
  });
  const rowOf = (s: SpellOption) => {
    const check = learnCheck(s);
    // Sin casilla, los que ya tiene llevan la marca
    if (!check && heldKeys.has(refKey(s.ref)))
      return { ...item(s, undefined), origin: granted.has(refKey(s.ref)) ? grantedText(refKey(s.ref))
        : mode === "spellbook" && s.data.level > 0 ? "En tu libro" : "Ya lo conoces" };
    return item(s, check);
  };

  // Casilla de las entradas gratis del Sabio de la escuela
  function freeCheck(s: SpellOption): SpellRowItem["check"] {
    const key = refKey(s.ref);
    const checked = freeSet.has(key);
    const reason = heldKeys.has(key) && !checked ? heldLabel(s)
      : picked.spells.includes(key) ? "Ya lo eliges para tu libro"
      : swapIns.includes(key) ? "Ya lo eliges como sustituto"
      : !checked && free && freePicked.length >= free.count ? `Ya has elegido ${free.count}. Desmarca uno para elegir otro`
      : undefined;
    return {
      checked: checked || heldKeys.has(key), disabled: !!reason, reason,
      label: `${checked ? "Quitar" : "Añadir gratis"} ${nameOf(s)}`,
      onChange: () => onChange({ ...value, free: checked ? freePicked.filter((k) => k !== key) : [...freePicked, key] }),
    };
  }
  const freeOptions = free
    ? list.filter((s) => s.data.school === free.school && s.data.level >= 1 && s.data.level <= free.maxLevel)
      .map((s) => item(s, freeCheck(s)))
    : [];

  const spellsOf = (keys: string[]) => keys.map((k) => byKey.get(k)).filter((s): s is SpellOption => !!s);
  const chosen = spellsOf([...picked.cantrips, ...picked.spells])
    .sort(byLevelAndName).map(rowOf)
    .concat(spellsOf(freePicked).sort(byLevelAndName).map((s) => ({ ...item(s, freeCheck(s)), origin: "Gratis" })));
  // Sustituciones: un truco y (en `levelUp`) un conjuro aprendido
  const swaps = [
    { field: "replaceCantrip" as const, allowed: !!pending?.optionalReplaceCantrip, cantrip: true, from: held.cantrips },
    { field: "replace" as const, allowed: !!pending?.optionalReplace && mode === "levelUp", cantrip: false, from: held.spells },
  ].filter((s) => s.allowed && s.from.length > 0);
  const setSwap = (f: "replace" | "replaceCantrip", v: SwapPick) => onChange({ ...value, [f]: v });

  // Abre la ficha del conjuro: añade `?spell=` a la dirección sin perder el resto
  const spellUrl = (ref: Ref) => {
    const params = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
    params.set("spell", refKey(ref));
    return `?${params.toString()}`;
  };
  const open: SpellOpener = (ref, from) => {
    opener.current = from;
    window.history.pushState(null, "", spellUrl(ref));
  };

  // Trucos y conjuros de nivel 1 o más, en vistas separadas con su contador (con un solo tipo, sin pestañas)
  const levelsInList = useMemo(() => [...new Set(list.map((s) => s.data.level))], [list]);
  const tabs = spellTabs({
    levels: levelsInList, counts, picked: { cantrips: picked.cantrips.length, spells: picked.spells.length }, maxLevel,
  });
  const [tabState, setTabState] = useState<SpellTabId | null>(() => initialSpellTab(tabs));
  const tab = tabs.length > 1 ? (tabs.find((t) => t.id === tabState) ?? tabs[0]).id : null;
  const filtered = list.filter((s) => inSpellTab(s.data.level, tab) && matchesSpellFilter(s, filter)
    && (!listFilter || s.data.classes.includes(listFilter))).map(rowOf);
  const tabsRef = useRef<HTMLDivElement>(null);

  // Lo que queda por elegir: una pestaña por tipo (o un contador si solo hay uno) y las entradas gratis
  const counters = [
    ...tabs.filter((t) => t.count > 0).map((t) => ({
      id: t.id,
      label: tabs.length > 1 ? t.label : `Elige ${plural(t.count, t.id === "cantrips" ? "truco" : "conjuro", t.id === "cantrips" ? "trucos" : "conjuros")}${t.id === "spells" ? ` ${levels(maxLevel)}${mode === "spellbook" ? " para tu libro" : ""}` : ""}`,
      done: t.done, value: `${t.picked}/${t.count}`, n: t.picked, of: t.count,
    })),
    ...(free ? [{
      id: "free", label: `Gratis de ${spellSchoolName(free.school)} (hasta ${free.count})`, done: freePicked.length === free.count,
      value: `${freePicked.length}/${free.count}`, n: freePicked.length, of: free.count,
    }] : []),
  ];
  // La lista empieza abierta mientras quede algo por elegir y plegada si ya está todo (p. ej. al volver a un borrador);
  // entonces se abre la revisión de lo elegido
  const allDone = counters.length > 0 && counters.every((c) => c.done);
  const [listOpen, setListOpen] = useState(() => counters.length > 0 && !allDone);
  const [reviewOpen, setReviewOpen] = useState(() => allDone && chosen.length > 0);

  function selectTab(id: SpellTabId) {
    setTabState(id);
    setListOpen(true);
    // Los niveles marcados en los filtros son de la otra vista
    if (filter.levels.length) setFilter({ ...filter, levels: [] });
  }
  // Flechas del teclado entre pestañas (patrón de pestañas de la WAI)
  function onTabKey(e: React.KeyboardEvent) {
    if (!tab || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = tabs.findIndex((t) => t.id === tab);
    const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    selectTab(tabs[next].id);
    tabsRef.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus();
  }
  const listTitle = props.accepts?.title ?? (extraLists ? "Listas de conjuros" : `Lista de ${props.casterName}`);
  const panelId = `${id}-panel`;

  const swapBlock = swaps.map((s) => {
    const pick = value[s.field];
    const taken = new Set([...heldKeys, ...picked.cantrips, ...picked.spells, ...swapIns.filter((k) => k !== pick.in)]);
    return (
      <SpellSwap
        key={s.field}
        id={`${id}-${s.field}`}
        what={s.cantrip ? "truco" : "conjuro"}
        from={s.from.map((h) => {
          const k = refKey(h.ref);
          const spell = byKey.get(k);
          return { key: k, name: spell ? nameOf(spell) : h.name || bareName(h.ref.key) };
        })}
        options={list.filter((o) => (s.cantrip ? o.data.level === 0 : o.data.level >= 1 && o.data.level <= maxLevel)
          && !taken.has(refKey(o.ref)))}
        value={pick}
        onChange={(v) => setSwap(s.field, v)}
        onOpen={open}
        href={spellUrl}
        minLevel={s.cantrip ? 0 : 1}
        maxLevel={s.cantrip ? 0 : maxLevel}
      />
    );
  });

  return (
    <div className="min-w-0 space-y-5">
      {counters.length > 0 ? (
        /* Siempre a la vista al desplazarse por la lista (bajo la barra de pasos en escritorio): qué falta por elegir,
           las pestañas y la revisión de lo elegido */
        <div className="sticky top-0 z-20 rounded-xl border border-line bg-panel p-2 shadow-[0_8px_20px_rgba(0,0,0,0.35)] lg:top-24">
          <div className="flex flex-wrap items-stretch gap-2">
            {tabs.length > 1 ? (
              <div ref={tabsRef} role="tablist" aria-label="Qué eliges" className="flex min-w-0 flex-[1_1_20rem] gap-2">
                {tabs.map((t) => {
                  const selected = t.id === tab;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      id={`${id}-tab-${t.id}`}
                      aria-selected={selected}
                      aria-controls={panelId}
                      tabIndex={selected ? 0 : -1}
                      onClick={() => selectTab(t.id)}
                      onKeyDown={onTabKey}
                      className={`min-h-11 min-w-0 flex-1 rounded-md border px-3 py-1.5 text-left transition-colors ${
                        selected ? "border-brand bg-brand/10" : "border-line hover:border-line-strong"
                      }`}
                    >
                      <TabCounter label={t.label} short={t.short} done={t.done} n={t.picked} of={t.count} />
                    </button>
                  );
                })}
              </div>
            ) : (
              <ul className="flex min-w-0 flex-[1_1_20rem] flex-wrap gap-x-6 gap-y-3 px-1 py-1" aria-label="Lo que eliges">
                {counters.filter((c) => c.id !== "free").map((c) => <Counter key={c.id} {...c} />)}
              </ul>
            )}
            {free && (
              <ul className="flex min-w-44 flex-1 px-1 py-1" aria-label="Gratis">
                {counters.filter((c) => c.id === "free").map((c) => <Counter key={c.id} {...c} />)}
              </ul>
            )}
            <button
              type="button"
              aria-expanded={reviewOpen}
              aria-controls={`${id}-review`}
              onClick={() => setReviewOpen((o) => !o)}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-md border border-line px-3 text-sm font-semibold text-fg transition-colors hover:border-line-strong"
            >
              Elegidos <span className="rounded-full bg-surface px-1.5 text-xs font-bold text-muted">{chosen.length}</span>
              <ChevronDown size={15} aria-hidden="true" className={`text-muted transition-transform ${reviewOpen ? "rotate-180" : ""}`} />
            </button>
          </div>
          {reviewOpen && (
            <div id={`${id}-review`} className="mt-2 max-h-48 animate-fade-in overflow-y-auto border-t border-line px-1 pt-2">
              {chosen.length === 0 ? (
                <p className="py-1 text-sm text-muted">Aún no has elegido ninguno.</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5" aria-label="Conjuros elegidos">
                  {chosen.map((c) => {
                    const removable = !!c.check?.checked && !c.check.disabled;
                    return (
                      <li key={refKey(c.ref)} className="flex items-center rounded-md border border-line bg-surface text-sm">
                        <a
                          href={spellUrl(c.ref)}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            open(c.ref, e.currentTarget);
                          }}
                          className="px-2 py-1 font-medium text-fg hover:text-brand-soft hover:underline"
                        >
                          {c.name}
                          {c.spell && <span className="ml-1.5 text-xs text-muted">{c.origin ?? (c.spell.data.level === 0 ? "Truco" : `Nv. ${c.spell.data.level}`)}</span>}
                        </a>
                        {removable && (
                          <button
                            type="button"
                            onClick={c.check!.onChange}
                            aria-label={`Quitar ${c.name}`}
                            className="flex size-7 items-center justify-center rounded-r-md text-muted transition-colors hover:bg-line hover:text-fg"
                          >
                            <X size={13} aria-hidden="true" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </div>
      ) : (
        <>
          <p className="text-sm text-muted">Este nivel no da conjuros nuevos, pero puedes sustituir uno de los que conoces.</p>
          {swapBlock}
        </>
      )}

      {free && (
        <div>
          <h3 className="font-heading text-sm font-bold text-fg">
            Gratis en tu libro ({spellSchoolName(free.school)})
          </h3>
          <p className="mt-1 text-sm text-muted">
            Puedes añadir hasta {plural(free.count, "conjuro", "conjuros")} de {spellSchoolName(free.school)}{" "}
            {levels(free.maxLevel)} a tu libro, además de los de este nivel.
          </p>
          <SpellList items={freeOptions} empty="No hay conjuros de esta escuela en los libros del personaje." onOpen={open} href={spellUrl} compact />
        </div>
      )}

      <details open={listOpen} onToggle={(e) => setListOpen(e.currentTarget.open)} className="group/list">
        <summary className="mb-3 flex cursor-pointer list-none items-center gap-2 font-heading text-sm font-bold text-fg hover:text-brand-soft [&::-webkit-details-marker]:hidden">
          <ChevronDown size={16} aria-hidden="true" className="shrink-0 transition-transform group-open/list:rotate-180" />
          <h3>{listTitle}{tab && <span className="font-normal text-muted"> · {tabs.find((t) => t.id === tab)?.label}</span>}</h3>
          <span className="font-sans text-meta font-normal text-muted">· pulsa un conjuro para ver qué hace</span>
        </summary>
        <div id={panelId} role={tab ? "tabpanel" : undefined} aria-labelledby={tab ? `${id}-tab-${tab}` : undefined}>
          {extraLists && tab !== "cantrips" && (
            <div className="mb-3 max-w-xs">
              <label htmlFor={`${id}-list`} className={labelClass}>Lista</label>
              <select id={`${id}-list`} className={field} value={listFilter} onChange={(e) => setListFilter(e.target.value)}>
                <option value="">Todas (trucos solo de {props.casterName})</option>
                {extraLists.map((l) => <option key={l} value={l}>{spellListName(l)}</option>)}
              </select>
            </div>
          )}
          <SpellFilters
            id={`${id}-filters`}
            value={filter}
            onChange={setFilter}
            tags={tags}
            minLevel={tab === "spells" ? 1 : 0}
            maxLevel={tab === "cantrips" ? 0 : listMax}
          />
          <p className="mb-1 text-sm text-muted" aria-live="polite">{filtered.length} {tab === "cantrips" ? "trucos" : "conjuros"}</p>
          <SpellList
            items={filtered}
            empty={list.length === 0
              ? `No hay conjuros ${props.accepts ? "para elegir" : "de esta clase"} en los libros del personaje.`
              : "Ningún conjuro coincide con los filtros."}
            onOpen={open}
            href={spellUrl}
            compact
            hideLevel={tab === "cantrips" || (tab === "spells" && listMax <= 1)}
          />
        </div>
      </details>

      {counters.length > 0 && swapBlock}

      <SpellDialog characterId={props.characterId} campaignId={props.campaignId} spells={byKey} opener={opener} />
    </div>
  );
}
