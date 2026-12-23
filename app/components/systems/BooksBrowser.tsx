"use client";

import { useState } from "react";
import Link from "next/link";
import { BookOpen, Search, SearchX } from "lucide-react";
import { BOOK_TYPES, bookEdition, bookSlug, bookType, contentsLine, EDITION_LABEL, filterBooks, type BookFilter, type BookSummary } from "@/lib/rules/catalog/bookCatalog";
import { bbcodeToText } from "@/lib/utils/bbcode";
import BookBadges from "@/app/components/systems/BookBadges";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { badge, field } from "@/app/components/ui/formStyles";

/* Libros de reglas de Sistemas, como la lista de Nivel20: buscador, filtro por tipo de contenido (y «Creados por mí» con
   sesión) y una fila por libro con su presentación y lo que trae. `core`: ids de las Reglas básicas. */
export default function BooksBrowser({ books, core, base, userId }: { books: BookSummary[]; core: string[]; base: string; userId: string | null }) {
  const [filter, setFilter] = useState<BookFilter>({ q: "", type: "" });
  const all = filterBooks(books, core, { q: "", type: "" }, userId);
  const shown = filterBooks(books, core, filter, userId);

  return (
    <div>
      <section role="search" aria-labelledby="books-search" className="mb-6 rounded-xl border border-line bg-panel p-5">
        <h2 id="books-search" className="mb-3 font-heading text-lg font-bold text-fg">Buscar libros de reglas</h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative min-w-0 sm:flex-[2]">
            <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input type="search" aria-label="Nombre" placeholder="Buscar por nombre" className={`${field} pl-9`} value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
          </div>
          <NativeSelect aria-label="Tipo de contenido" className="sm:flex-1" filled={!!filter.type} value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value as BookFilter["type"] })}>
            <option value="">Tipo de contenido</option>
            {Object.entries(BOOK_TYPES).map(([id, t]) => <option key={id} value={id}>{t.label}</option>)}
            {userId && <option value="mine">Creados por mí</option>}
          </NativeSelect>
        </div>
      </section>

      <p aria-live="polite" className="mb-2 text-xs text-muted">{shown.length} de {all.length} libros</p>
      {shown.length === 0 ? (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ningún libro coincide.
          <button type="button" onClick={() => setFilter({ q: "", type: "" })} className="font-semibold text-brand-soft hover:underline">Quitar búsqueda y filtros</button>
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {shown.map((b) => {
            const type = bookType(b, core);
            const edition = bookEdition(b);
            const about = bbcodeToText(b.description).trim();
            return (
              <li key={b.id} className="relative flex gap-4 p-4 transition-colors hover:bg-surface/60">
                <span aria-hidden="true" className={`flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line-strong bg-surface ${b.imageUrl ? "" : "px-1"} text-center font-heading text-[0.65rem] font-bold uppercase leading-tight text-muted wrap-anywhere`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {b.imageUrl ? <img src={b.imageUrl} alt="" loading="lazy" className="size-full object-cover" /> : b.key && b.key.length <= 6 ? b.key : <BookOpen size={22} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
                    <h3 className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                      <Link href={`${base}/${bookSlug(b)}`} className="after:absolute after:inset-0 hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-brand-soft">
                        {b.name}
                      </Link>
                      <BookBadges book={b} type={type} />
                      {b.archived && <span className={badge}>Archivado</span>}
                    </h3>
                    <span className="text-xs font-semibold text-brand-soft">{BOOK_TYPES[type].label}</span>
                  </div>
                  {about && <p className="mt-1 line-clamp-2 text-sm text-fg/85">{about}</p>}
                  <p className="mt-1 text-sm text-fg/85">{contentsLine(b.counts, 5) || "Aún sin contenido."}</p>
                  <p className="mt-1 text-xs text-muted">
                    {[edition && EDITION_LABEL[edition], b.author && `Creado por ${b.author.name}`, type === "thirdParty" && b.attribution].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
