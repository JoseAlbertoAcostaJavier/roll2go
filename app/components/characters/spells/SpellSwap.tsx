"use client";

import { useMemo, useState } from "react";
import { Check, Repeat } from "lucide-react";
import type { SpellOption } from "@/lib/rules/catalog/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { EMPTY_SPELL_FILTER, matchesSpellFilter, type SpellFilter } from "@/lib/rules/dnd2024/spells/spellFilters";
import type { SwapPick } from "@/lib/rules/dnd2024/spells/spellPicks";
import type { Ref } from "@/lib/rules/types";
import SpellFilters from "./SpellFilters";
import SpellList, { type SpellOpener, type SpellRowItem } from "./SpellList";

const nameOf = (s: SpellOption) => s.nameEs ?? s.name;

/* Sustitución opcional de un truco o un conjuro, como intercambio guiado: primero cuál sale (o «No sustituir») y,
   después, cuál entra, con los filtros solo en esa segunda lista. A medias no vale: o las dos partes o ninguna. */
export default function SpellSwap({ id, what, from, options, value, onChange, onOpen, href, minLevel, maxLevel, note }: {
  id: string;
  what: "truco" | "conjuro";
  /** Los que tiene y puede sustituir (clave `libro:clave` y nombre). */
  from: { key: string; name: string }[];
  /** Los que pueden entrar (ya sin los que tiene ni los elegidos en otro sitio). */
  options: SpellOption[];
  value: SwapPick;
  onChange: (v: SwapPick) => void;
  onOpen: SpellOpener;
  href: (ref: Ref) => string;
  /** Niveles que ofrecen los filtros. */
  minLevel: number;
  maxLevel: number;
  /** Una línea más bajo el título («del mismo nivel»…). */
  note?: string;
}) {
  const [filter, setFilter] = useState<SpellFilter>(EMPTY_SPELL_FILTER);
  const tags = useMemo(() => [...new Set(options.flatMap((s) => s.data.tags))].sort((a, b) => a.localeCompare(b, "es")), [options]);
  const outName = from.find((f) => f.key === value.out)?.name ?? "";
  const inSpell = options.find((o) => refKey(o.ref) === value.in);
  const items: SpellRowItem[] = options.filter((s) => matchesSpellFilter(s, filter)).map((s) => {
    const key = refKey(s.ref);
    const checked = value.in === key;
    return {
      ref: s.ref, name: nameOf(s), spell: s,
      check: {
        checked, disabled: false,
        label: checked ? `Quitar ${nameOf(s)}` : `Aprender ${nameOf(s)} en lugar de ${outName}`,
        onChange: () => onChange({ ...value, in: checked ? "" : key }),
      },
    };
  });
  const radio = (active: boolean) =>
    `flex min-h-10 cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-sm transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-soft ${
      active ? "border-brand bg-brand/10 font-semibold text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"
    }`;

  return (
    <section aria-labelledby={`${id}-title`} className="space-y-4 rounded-xl border border-line p-4">
      <header>
        <h3 id={`${id}-title`} className="flex flex-wrap items-center gap-2 font-heading text-base font-bold text-fg">
          <Repeat size={16} aria-hidden="true" className="text-muted" />
          Sustituir un {what}
          <span className="rounded-full border border-line px-2 py-0.5 font-sans text-meta font-medium text-muted">Opcional</span>
        </h3>
        <p className="mt-1 text-sm text-muted">
          Puedes cambiar un {what} que ya conoces por otro{note ? ` ${note}` : ""}. Si no quieres, déjalo en «No sustituir».
        </p>
      </header>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-sm font-semibold text-fg">1. ¿Qué {what} sustituyes?</legend>
        <div className="flex flex-wrap gap-2">
          {[{ key: "", name: "No sustituir" }, ...from].map((f) => (
            <label key={f.key || "none"} className={radio(value.out === f.key)}>
              <input
                type="radio"
                name={`${id}-out`}
                value={f.key}
                checked={value.out === f.key}
                onChange={() => onChange({ out: f.key, in: f.key ? value.in : "" })}
                className="sr-only"
              />
              {value.out === f.key && <Check size={14} strokeWidth={3} aria-hidden="true" className="shrink-0" />}
              {f.name}
            </label>
          ))}
        </div>
      </fieldset>

      {value.out && (
        <div className="animate-fade-in border-t border-line pt-4">
          <h4 className="mb-1 text-sm font-semibold text-fg">2. ¿Cuál aprendes en lugar de {outName}?</h4>
          {inSpell ? (
            <p className="mb-3 flex items-center gap-1.5 text-sm text-fg" role="status">
              <Check size={14} strokeWidth={3} aria-hidden="true" className="text-success" />
              {nameOf(inSpell)} en lugar de {outName}.
            </p>
          ) : (
            <p className="mb-3 text-sm text-muted" role="status">
              Elige uno de la lista, o vuelve a «No sustituir».
            </p>
          )}
          <SpellFilters id={`${id}-filters`} value={filter} onChange={setFilter} tags={tags} minLevel={minLevel} maxLevel={maxLevel} />
          <p className="mb-1 text-sm text-muted" aria-live="polite">{items.length} {what === "truco" ? "trucos" : "conjuros"}</p>
          <SpellList
            items={items}
            empty={options.length === 0 ? `No hay ningún ${what} disponible para sustituirlo.` : "Ningún conjuro coincide con los filtros."}
            onOpen={onOpen}
            href={href}
            compact
            hideLevel={maxLevel === minLevel}
          />
        </div>
      )}
    </section>
  );
}
