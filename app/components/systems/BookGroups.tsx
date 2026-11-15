"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown, Search } from "lucide-react";
import { field } from "@/app/components/ui/formStyles";

export type GroupItem = { key: string; search: string; node: ReactNode };
export type CatalogGroup = { bookId: string; bookName: string; items: GroupItem[] };

const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Grupos por libro, plegables (abierto el primero), con un buscador por nombre o libro; al buscar se abren los grupos con
// resultados y se ocultan los vacíos
export default function BookGroups({ groups, searchLabel, empty }: { groups: CatalogGroup[]; searchLabel: string; empty: string }) {
  const [q, setQ] = useState("");
  const needle = norm(q.trim());
  const shown = groups
    .map((g) => ({ ...g, items: needle ? g.items.filter((i) => norm(`${i.search} ${g.bookName}`).includes(needle)) : g.items }))
    .filter((g) => g.items.length > 0);
  const total = shown.reduce((n, g) => n + g.items.length, 0);

  return (
    <div>
      <label className="relative mb-6 block max-w-md">
        <span className="sr-only">{searchLabel}</span>
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar por nombre o libro" className={`${field} pl-9`} />
      </label>
      <p role="status" className={needle ? "mb-4 text-sm text-muted" : "sr-only"}>{needle ? `${total} resultados` : ""}</p>
      {shown.length === 0 && (
        <p className="rounded-xl border border-dashed border-line p-10 text-center text-muted">{needle ? "Nada coincide con esa búsqueda." : empty}</p>
      )}
      <div className="space-y-6">
        {shown.map((g, i) => (
          <details key={`${g.bookId}-${needle ? "q" : "all"}`} open={needle ? true : i === 0} className="group/book">
            <summary className="mb-4 flex cursor-pointer list-none items-center gap-2 font-heading text-xl font-bold text-white">
              {g.bookName}
              <span className="text-sm font-normal text-muted">({g.items.length})</span>
              <ChevronDown size={18} aria-hidden="true" className="text-muted transition-transform group-open/book:rotate-180" />
            </summary>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(20rem,100%),1fr))] gap-5">
              {g.items.map((it) => <div key={it.key}>{it.node}</div>)}
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
