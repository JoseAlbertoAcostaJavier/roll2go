"use client";

import { useId, useMemo, useRef, useState } from "react";
import type { SpellOption } from "@/lib/rules/catalog/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { EMPTY_SPELL_FILTER, matchesSpellFilter, type SpellFilter } from "@/lib/rules/dnd2024/spells/spellFilters";
import { spellLevelLabel } from "@/lib/rules/dnd2024/spells/spellTextClient";
import type { Ref } from "@/lib/rules/types";
import SpellDialog from "@/app/components/characters/spells/SpellDialog";
import SpellFilters from "@/app/components/characters/spells/SpellFilters";
import SpellList, { type SpellOpener } from "@/app/components/characters/spells/SpellList";

// Conjuros de una clase en la sección Sistemas, con los mismos filtros, filas y ficha de conjuro que el creador y la subida
// de nivel: búsqueda por nombre, niveles (0 = trucos), escuela y etiquetas
// `query`: la consulta de la página (libro y pestaña), para que el enlace de cada conjuro sea igual en servidor y cliente
export default function ClassSpellBrowser({ spells, query }: { spells: SpellOption[]; query: string }) {
  const id = useId();
  const [filter, setFilter] = useState<SpellFilter>(EMPTY_SPELL_FILTER);
  const opener = useRef<HTMLElement | null>(null);
  const byKey = useMemo(() => new Map(spells.map((s) => [refKey(s.ref), s])), [spells]);
  const tags = useMemo(() => [...new Set(spells.flatMap((s) => s.data.tags))].sort((a, b) => a.localeCompare(b, "es")), [spells]);
  const maxLevel = Math.max(0, ...spells.map((s) => s.data.level));

  const shown = spells.filter((s) => matchesSpellFilter(s, filter));
  const levels = [...new Set(shown.map((s) => s.data.level))].sort((a, b) => a - b);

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

  return (
    <div>
      <SpellFilters id={`${id}-filters`} value={filter} onChange={setFilter} tags={tags} maxLevel={maxLevel} />
      <p aria-live="polite" className="mb-4 mt-2 text-xs text-muted">{shown.length} de {spells.length} conjuros</p>
      {shown.length === 0 && <p className="rounded-lg border border-dashed border-line p-8 text-center text-muted">Ningún conjuro coincide con esos filtros.</p>}
      <div className="space-y-6">
        {levels.map((l) => (
          <section key={l} aria-labelledby={`${id}-level-${l}`}>
            <h3 id={`${id}-level-${l}`} className="mb-1 border-b border-line pb-1 font-heading font-bold text-white">{l === 0 ? "Trucos" : spellLevelLabel(l)}</h3>
            <SpellList
              items={shown.filter((s) => s.data.level === l).map((s) => ({ ref: s.ref, name: s.nameEs ?? s.name, spell: s }))}
              empty=""
              onOpen={open}
              href={spellUrl}
            />
          </section>
        ))}
      </div>
      <SpellDialog characterId={null} spells={byKey} opener={opener} />
    </div>
  );
}
