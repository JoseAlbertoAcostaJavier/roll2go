"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, SearchX } from "lucide-react";
import { EMPTY_MONSTER_FILTER, filterMonsters, monsterFilterFrom, monsterFilterQuery, type MonsterFilter, type MonsterRow } from "@/lib/rules/catalog/monsterRows";
import { CHALLENGE_RATINGS, crLabel, MONSTER_CATEGORIES, monsterTypeLabel, monsterTypes } from "@/lib/rules/dnd2024/catalog/monsterLabels";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { field, secondaryButton } from "@/app/components/ui/formStyles";

// Filas por tanda (hay casi dos mil)
const PAGE_SIZE = 50;
const crOptions = (prefix: string) => CHALLENGE_RATINGS.map((cr) => <option key={cr} value={cr}>{prefix} {cr}</option>);

/* Bestiario de Sistemas: buscador con filtros y tabla, como en Nivel20. Los filtros se guardan en la dirección para que al
   volver de una criatura la lista siga igual. `rows` llega ordenado por nombre; `base`: dirección del Bestiario. */
export default function MonsterBrowser({ rows, base }: { rows: MonsterRow[]; base: string }) {
  const params = useSearchParams();
  const [filter, setFilter] = useState<MonsterFilter>(() => monsterFilterFrom(new URLSearchParams(params.toString())));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const types = useMemo(
    () => [...new Set(rows.flatMap((r) => monsterTypes(r.type)))].map((id) => ({ id, label: monsterTypeLabel(id) })).sort((a, b) => a.label.localeCompare(b.label, "es")),
    [rows],
  );
  const found = useMemo(() => filterMonsters(rows, filter), [rows, filter]);

  function change(patch: Partial<MonsterFilter>) {
    const next = { ...filter, ...patch };
    setFilter(next);
    setLimit(PAGE_SIZE);
    const query = monsterFilterQuery(next);
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }

  return (
    <div>
      <section role="search" aria-labelledby="monster-search" className="mb-6 rounded-xl border border-line bg-panel p-5">
        <h2 id="monster-search" className="mb-3 font-heading text-lg font-bold text-fg">Buscar criaturas</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
          <div className="relative col-span-2">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" aria-label="Nombre" placeholder="Buscar por nombre" className={`${field} pl-9`} value={filter.q} onChange={(e) => change({ q: e.target.value })} />
          </div>
          <NativeSelect aria-label="Categoría" className="lg:col-span-2" filled={!!filter.category} value={filter.category} onChange={(e) => change({ category: e.target.value as MonsterFilter["category"] })}>
            <option value="">Categoría</option>
            {Object.entries(MONSTER_CATEGORIES).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Tipo" className="lg:col-span-2" filled={!!filter.type} value={filter.type} onChange={(e) => change({ type: e.target.value })}>
            <option value="">Tipo</option>
            {types.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </NativeSelect>
          <NativeSelect aria-label="Valor de desafío desde" className="lg:col-span-2" filled={!!filter.from} value={filter.from} onChange={(e) => change({ from: e.target.value })}>
            <option value="">VD desde</option>
            {crOptions("VD desde")}
          </NativeSelect>
          <NativeSelect aria-label="Valor de desafío hasta" className="lg:col-span-2" filled={!!filter.to} value={filter.to} onChange={(e) => change({ to: e.target.value })}>
            <option value="">VD hasta</option>
            {crOptions("VD hasta")}
          </NativeSelect>
          <NativeSelect aria-label="Orden" className="col-span-2" value={filter.sort} onChange={(e) => change({ sort: e.target.value as MonsterFilter["sort"] })}>
            <option value="name">Ordenar por nombre</option>
            <option value="cr">Ordenar por desafío</option>
          </NativeSelect>
        </div>
      </section>

      <p aria-live="polite" className="mb-2 text-xs text-muted">{found.length} de {rows.length} criaturas</p>
      {found.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ninguna criatura coincide.
          <button type="button" onClick={() => change(EMPTY_MONSTER_FILTER)} className="font-semibold text-brand-soft hover:underline">Quitar búsqueda y filtros</button>
        </p>
      ) : (
        <div className="overflow-hidden rounded-xl border border-line bg-panel">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-line-strong text-fg">
                <th scope="col" className="w-14 px-4 py-3 font-bold sm:w-20"><abbr title="Valor de desafío" className="no-underline">VD</abbr></th>
                <th scope="col" className="px-2 py-3 font-bold sm:px-4">Nombre</th>
                <th scope="col" className="hidden px-4 py-3 font-bold sm:table-cell">Tipo</th>
                <th scope="col" className="hidden px-4 py-3 font-bold md:table-cell">Alineamiento</th>
                <th scope="col" className="hidden px-4 py-3 font-bold sm:table-cell">Origen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {found.slice(0, limit).map((r) => (
                // Toda la fila lleva a la criatura: el enlace del nombre se estira sobre ella
                <tr key={`${r.slug}|${r.original}`} className="relative transition-colors hover:bg-surface/60">
                  <td className="px-4 py-3 align-top tabular-nums">{crLabel(r.cr)}</td>
                  <th scope="row" className="px-2 py-3 align-top font-semibold text-fg sm:px-4">
                    <Link href={`${base}/${r.slug}`} prefetch={false} className="after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-brand-soft">
                      {r.portraitUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={r.portraitUrl} alt="" loading="lazy" width={32} height={32} className="mr-2.5 inline-block size-8 rounded-md object-cover" />
                      )}
                      {r.name}
                    </Link>
                    <span className="mt-0.5 block text-xs font-normal text-muted sm:hidden">{monsterTypeLabel(r.type)} · {r.basic ? "Reglas básicas" : r.book}</span>
                  </th>
                  <td className="hidden px-4 py-3 align-top sm:table-cell">{monsterTypeLabel(r.type)}</td>
                  <td className="hidden px-4 py-3 align-top md:table-cell">{r.alignment}</td>
                  <td className="hidden px-4 py-3 align-top sm:table-cell">
                    {r.basic ? <span className="inline-flex items-center gap-1.5"><BasicRulesBadge size={13} /> Reglas básicas</span> : r.book}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {found.length > limit && (
        <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)} className={`${secondaryButton} mx-auto mt-4`}>
          Mostrar más ({found.length - limit})
        </button>
      )}
    </div>
  );
}
