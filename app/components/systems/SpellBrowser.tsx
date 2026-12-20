"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { SpellOption } from "@/lib/rules/catalog/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { EMPTY_SPELL_FILTER, matchesSpellFilter, type SpellFilter, type SpellListOption } from "@/lib/rules/dnd2024/spells/spellFilters";
import { spellLevelLabel } from "@/lib/rules/dnd2024/spells/spellTextClient";
import type { Ref } from "@/lib/rules/types";
import SpellDialog from "@/app/components/characters/spells/SpellDialog";
import SpellFilters from "@/app/components/characters/spells/SpellFilters";
import SpellList, { type SpellOpener } from "@/app/components/characters/spells/SpellList";
import OnlySpanish from "@/app/components/systems/OnlySpanish";
import SortToggle from "@/app/components/systems/SortToggle";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import { secondaryButton } from "@/app/components/ui/formStyles";

type SpellSort = "name" | "level";
const SORTS: { id: SpellSort; label: string }[] = [{ id: "name", label: "Nombre" }, { id: "level", label: "Nivel" }];
// Filas por tanda en la página de Conjuros (hay cientos)
const PAGE_SIZE = 50;

/* Conjuros en la sección Sistemas, con los mismos filtros, filas y ficha de conjuro que el creador y la subida de nivel.
   - En una clase: sus conjuros agrupados por nivel.
   - Con `classes` (la página Conjuros): todos, con filtro por clase, orden por nombre o por nivel, «Solo en español» y por
     tandas. `spells` llega ordenado por nombre.
   `query`: la consulta de la página (la pestaña), para que el enlace de cada conjuro sea igual en servidor y cliente. */
export default function SpellBrowser({ spells, query = "", classes }: { spells: SpellOption[]; query?: string; classes?: SpellListOption[] }) {
  const id = useId();
  const full = !!classes;
  const [filter, setFilter] = useState<SpellFilter>(EMPTY_SPELL_FILTER);
  const [sort, setSort] = useState<SpellSort>(full ? "name" : "level");
  const [onlyEs, setOnlyEs] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const opener = useRef<HTMLElement | null>(null);
  const byKey = useMemo(() => new Map(spells.map((s) => [refKey(s.ref), s])), [spells]);
  const tags = useMemo(() => [...new Set(spells.flatMap((s) => s.data.tags))].sort((a, b) => a.localeCompare(b, "es")), [spells]);
  const maxLevel = Math.max(0, ...spells.map((s) => s.data.level));
  const untranslated = full ? spells.filter((s) => !s.nameEs).length : 0;

  const matching = spells.filter((s) => matchesSpellFilter(s, filter) && (!onlyEs || !!s.nameEs));
  // El orden es estable: dentro de cada nivel se mantiene el de nombre
  const ordered = sort === "level" ? [...matching].sort((a, b) => a.data.level - b.data.level) : matching;
  const shown = full ? ordered.slice(0, limit) : ordered;
  const levels = [...new Set(shown.map((s) => s.data.level))];

  // Al cambiar los filtros o el orden se vuelve a la primera tanda
  const restart = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setLimit(PAGE_SIZE);
  };

  // La ficha del conjuro se abre con `?spell=` sin perder la pestaña
  const spellUrl = (ref: Ref) => {
    const params = new URLSearchParams(query);
    params.set("spell", refKey(ref));
    return `?${params.toString()}`;
  };
  const open: SpellOpener = (ref, from) => {
    opener.current = from;
    window.history.pushState(null, "", spellUrl(ref));
  };
  const list = (items: SpellOption[]) => (
    <SpellList
      items={items.map((s) => ({ ref: s.ref, name: s.nameEs ?? s.name, spell: s, action: full && !s.nameEs ? <UntranslatedTag /> : undefined }))}
      empty=""
      onOpen={open}
      href={spellUrl}
    />
  );

  return (
    <div>
      <SpellFilters id={`${id}-filters`} value={filter} onChange={restart(setFilter)} tags={tags} maxLevel={maxLevel} classes={classes} />
      {full && (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <SortToggle options={SORTS} value={sort} onChange={restart(setSort)} />
          {untranslated > 0 && <OnlySpanish checked={onlyEs} onChange={restart(setOnlyEs)} hidden={untranslated} />}
        </div>
      )}
      <p aria-live="polite" className="mb-4 mt-2 text-xs text-muted">{matching.length} de {spells.length} conjuros</p>
      {shown.length === 0 && <p className="rounded-lg border border-dashed border-line p-8 text-center text-muted">Ningún conjuro coincide con esos filtros.</p>}
      {sort === "name" ? shown.length > 0 && list(shown) : (
        <div className="space-y-6">
          {levels.map((l) => (
            <section key={l} aria-labelledby={`${id}-level-${l}`}>
              <h3 id={`${id}-level-${l}`} className="mb-1 border-b border-line pb-1 font-heading font-bold text-fg">{l === 0 ? "Trucos" : spellLevelLabel(l)}</h3>
              {list(shown.filter((s) => s.data.level === l))}
            </section>
          ))}
        </div>
      )}
      {shown.length < ordered.length && (
        <button type="button" onClick={() => setLimit((n) => n + PAGE_SIZE)} className={`${secondaryButton} mx-auto mt-6`}>
          Mostrar más <span className="font-normal text-muted">({ordered.length - shown.length} restantes)</span>
        </button>
      )}
      <SpellDialog characterId={null} spells={byKey} opener={opener} />
    </div>
  );
}
