"use client";

import { useMemo, useRef } from "react";
import type { SpellOption } from "@/lib/rules/catalog/types";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { fitsFeatSpell } from "@/lib/rules/dnd2024/spells/featSpells";
import { ABILITY_NAMES, spellListName } from "@/lib/rules/dnd2024/sheet/labels";
import type { PendingChoice } from "@/lib/rules/dnd2024/levels/pendingChoices";
import type { Named } from "@/lib/rules/dnd2024/sheet/sheet";
import type { SpellPick } from "@/lib/rules/dnd2024/spells/spellPicks";
import type { Ability, FeatSpellFilter, Ref } from "@/lib/rules/types";
import type { GrantedSpell } from "@/lib/rules/dnd2024/spells/grantedSpells";
import { labelClass } from "@/app/components/ui/formStyles";
import NativeSelect from "@/app/components/ui/NativeSelect";
import SpellDialog from "../../spells/SpellDialog";
import SpellSwap from "../../spells/SpellSwap";
import type { SpellOpener } from "../../spells/SpellList";
import SpellsStep from "./SpellsStep";

type Props = {
  id: string;
  /** Elección `featSpells` (con `spells` y `featSpells`). */
  p: PendingChoice;
  spells: SpellOption[];
  /** Conjuros que ya tiene por otras vías (`libro:clave`). */
  granted?: GrantedSpell[];
  /** Los que conserva de la dote (de ahí sale el que se cambia, si la elección lo permite). */
  held?: Named[];
  value: SpellPick;
  onChange: (value: SpellPick) => void;
  ability: Ability | "";
  onAbility: (ability: Ability) => void;
  characterId: string | null;
  campaignId: string | null;
};

const NO_SPELLS = { cantrips: [], spells: [] };
const nameOf = (s: SpellOption) => s.nameEs ?? s.name;

/* Conjuros de una dote (Iniciado en la magia, Tocado por los feéricos…) o de una invocación (Pacto del tomo) al crear el
   personaje o al subir de nivel: la lista, si la dote deja elegirla (Iniciado en la magia base); la característica de
   lanzamiento, si la deja elegir; los conjuros que cumplen su filtro en modo selección y, si la elección lo permite, el
   cambio opcional de uno de los que ya tiene por otro del mismo nivel. */
export default function FeatSpellsStep({ id, p, ability, onAbility, held = [], ...rest }: Props) {
  const fs = p.featSpells;
  const { value, onChange, spells } = rest;
  const list = fs?.lists ? (fs.lists.includes(value.list ?? "") ? value.list : undefined) : undefined;
  // Los filtros de la dote, con la lista elegida
  const filters = useMemo(() => {
    const withList = (f: FeatSpellFilter | undefined) => (f && list ? { ...f, classes: [list] } : f);
    return { cantrip: withList(fs?.cantrip), spell: withList(fs?.spell) };
  }, [fs, list]);
  const opener = useRef<HTMLElement | null>(null);
  const accepts = useMemo(() => ({
    test: (s: SpellOption) => fitsFeatSpell(s.data, s.data.level === 0 ? filters.cantrip : filters.spell),
    title: "Conjuros que puedes elegir",
  }), [filters]);
  if (!fs || !p.spells) return null;
  const spellUrl = (ref: Ref) => {
    const params = new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);
    params.set("spell", refKey(ref));
    return `?${params.toString()}`;
  };
  const open: SpellOpener = (ref, from) => {
    opener.current = from;
    window.history.pushState(null, "", spellUrl(ref));
  };
  const byKey = new Map(spells.map((s) => [refKey(s.ref), s]));

  // Cambio de uno de los que tiene: por otro del mismo nivel que cumpla el filtro de la dote
  const swap = value.replace;
  const outSpell = swap.out ? byKey.get(swap.out) : undefined;
  const taken = new Set([
    ...held.map((h) => refKey(h.ref)), ...(rest.granted ?? []).map((g) => g.key), ...value.cantrips, ...value.spells,
  ]);
  const swapOptions = outSpell
    ? spells.filter((s) => {
      const filter = outSpell.data.level === 0 ? filters.cantrip : filters.spell;
      return !taken.has(refKey(s.ref)) && fitsFeatSpell(s.data, filter && { ...filter, level: outSpell.data.level });
    }).sort((a, b) => nameOf(a).localeCompare(nameOf(b), "es"))
    : [];
  const setSwap = (out: string, inKey: string) => onChange({ ...value, replace: { out, in: inKey } });
  // Sin la lista elegida (dote base), no se pueden elegir los conjuros
  const needsList = !!fs.lists && !list;

  return (
    <div className="min-w-0 space-y-4">
      {(fs.lists || fs.abilities) && (
        <div className="flex flex-wrap gap-4">
          {fs.lists && (
            <div className="w-full max-w-xs">
              <label htmlFor={`${id}-list`} className={labelClass}>Lista de conjuros</label>
              <NativeSelect
                id={`${id}-list`}
                value={list ?? ""}
                // Otra lista deja sin elegir los conjuros de la anterior
                onChange={(e) => onChange({ ...value, list: e.target.value, cantrips: [], spells: [], replace: { out: "", in: "" } })}
              >
                <option value="" disabled>Elige una</option>
                {fs.lists.map((l) => <option key={l} value={l}>{spellListName(l)}</option>)}
              </NativeSelect>
            </div>
          )}
          {fs.abilities && (
            <div className="w-full max-w-xs">
              <label htmlFor={`${id}-ability`} className={labelClass}>Característica de lanzamiento</label>
              <NativeSelect
                id={`${id}-ability`}
                value={ability}
                onChange={(e) => onAbility(e.target.value as Ability)}
              >
                <option value="" disabled>Elige una</option>
                {fs.abilities.map((a) => <option key={a} value={a}>{ABILITY_NAMES[a]}</option>)}
              </NativeSelect>
            </div>
          )}
        </div>
      )}

      {p.optionalReplace && held.length > 0 && !needsList && (
        <SpellSwap
          id={`${id}-swap`}
          what="conjuro"
          note="del mismo nivel que cumpla lo que pide la dote"
          from={held.map((h) => {
            const k = refKey(h.ref);
            const s = byKey.get(k);
            return { key: k, name: s ? nameOf(s) : h.name || bareName(h.ref.key) };
          })}
          options={swapOptions}
          value={swap}
          onChange={(v) => setSwap(v.out, v.in)}
          onOpen={open}
          href={spellUrl}
          minLevel={outSpell?.data.level ?? 0}
          maxLevel={outSpell?.data.level ?? 0}
        />
      )}

      {needsList ? (
        <p className="text-sm text-muted">Elige primero la lista de la que salen sus conjuros.</p>
      ) : p.count > 0 && (
        <SpellsStep
          id={id}
          casterName={p.label}
          mode="levelUp"
          listId=""
          accepts={accepts}
          maxLevel={p.spells.maxLevel}
          // (el cambio de conjuro va arriba)
          pending={{ ...p, optionalReplace: false }}
          held={NO_SPELLS}
          {...rest}
        />
      )}
      {!(p.count > 0 && !needsList) && (
        <SpellDialog characterId={rest.characterId} campaignId={rest.campaignId} spells={byKey} opener={opener} />
      )}
    </div>
  );
}
