"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ChevronRight, LoaderCircle, Search, SearchX } from "lucide-react";
import LocalDate from "@/app/components/ui/LocalDate";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { badge, field, secondaryButton } from "@/app/components/ui/formStyles";
import { BOOK_CONTENTS, EDITION_LABEL } from "@/lib/rules/catalog/bookCatalog";
import { filterCollection, repoOf, type CollectionFilter, type CollectionItem } from "@/lib/rules/import/collection";
import { ALREADY_HERE, type ImportCollection } from "@/lib/shared/bookImport";

const PAGE_SIZE = 30;
const REPO_LABEL = { official: "Oficiales", homebrew: "Comunidad", "unearthed-arcana": "Unearthed Arcana" } as const;
const EMPTY: CollectionFilter = { q: "", kind: "", edition: "", repo: "" };
const KINDS = BOOK_CONTENTS.filter(([kind]) => kind !== "action");

/* La colección de 5etools: buscador con filtros, que se guardan en la dirección, y una fila por libro. Al pulsar una se revisa
   lo que trae. `opening`: el que se está abriendo; `failed`: el último que no se ha podido abrir. */
export default function CollectionBrowser({ opening, failed, busy, onPick }: {
  opening: string; failed: { path: string; error: string } | null; busy: boolean; onPick: (path: string) => void;
}) {
  const params = useSearchParams();
  const [data, setData] = useState<ImportCollection | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [filter, setFilter] = useState<CollectionFilter>(() => ({
    q: params.get("q") ?? "",
    kind: KINDS.find(([k]) => k === params.get("tipo"))?.[0] ?? "",
    edition: (["2024", "2014"] as const).find((e) => e === params.get("reglas")) ?? "",
    repo: (Object.keys(REPO_LABEL) as (keyof typeof REPO_LABEL)[]).find((r) => r === params.get("coleccion")) ?? "",
  }));

  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/books/import/collection", { signal: abort.signal })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok || !body?.items) throw new Error(body?.error);
        setData(body);
      })
      .catch((err: Error) => { if (!abort.signal.aborted) setError(err instanceof TypeError || !err.message ? "No se ha podido cargar la colección." : err.message); });
    return () => abort.abort();
  }, [attempt]);

  const found = useMemo(() => filterCollection(data?.items ?? [], filter), [data, filter]);
  const mine = useMemo(() => new Set(data?.mine), [data]);
  const here = useMemo(() => new Set(data?.here), [data]);

  function change(patch: Partial<CollectionFilter>) {
    const next = { ...filter, ...patch };
    setFilter(next);
    setLimit(PAGE_SIZE);
    const query = new URLSearchParams(window.location.search);
    for (const [name, value] of [["q", next.q.trim()], ["tipo", next.kind], ["reglas", next.edition], ["coleccion", next.repo]]) {
      if (value) query.set(name, value);
      else query.delete(name);
    }
    window.history.replaceState(null, "", query.size ? `?${query}` : window.location.pathname);
  }

  if (error)
    return (
      <p role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
        {error}
        <button type="button" className="font-semibold text-brand-soft hover:underline" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Reintentar</button>
      </p>
    );

  return (
    <div>
      <div role="search" aria-label="Buscar en la colección" className="mb-4 grid gap-3 sm:grid-cols-3">
        <div className="relative sm:col-span-3">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" aria-label="Nombre, autor o sigla" placeholder="Buscar por nombre, autor o sigla" className={`${field} pl-9`} value={filter.q} onChange={(e) => change({ q: e.target.value })} />
        </div>
        <NativeSelect aria-label="Colección" filled={!!filter.repo} value={filter.repo} onChange={(e) => change({ repo: e.target.value as CollectionFilter["repo"] })}>
          <option value="">Colección</option>
          {Object.entries(REPO_LABEL).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Contenido" filled={!!filter.kind} value={filter.kind} onChange={(e) => change({ kind: e.target.value as CollectionFilter["kind"] })}>
          <option value="">Contenido</option>
          {KINDS.map(([id, , many]) => <option key={id} value={id}>{many[0].toUpperCase() + many.slice(1)}</option>)}
        </NativeSelect>
        <NativeSelect aria-label="Reglas" filled={!!filter.edition} value={filter.edition} onChange={(e) => change({ edition: e.target.value as CollectionFilter["edition"] })}>
          <option value="">Reglas</option>
          <option value="2024">{EDITION_LABEL[2024]}</option>
          <option value="2014">{EDITION_LABEL[2014]}</option>
        </NativeSelect>
      </div>
      <p className="mb-4 text-sm text-muted">El contenido se importa en su idioma, casi siempre inglés.</p>
      {data?.communityDown && <p role="status" className="mb-4 text-sm font-semibold text-brand-soft">Ahora mismo solo se pueden ver los libros oficiales. Puedes subir un archivo.</p>}

      <p aria-live="polite" className="mb-2 text-xs text-muted">
        {data ? `${found.length.toLocaleString("es-ES")} de ${data.items.length.toLocaleString("es-ES")} libros` : "Cargando la colección…"}
      </p>
      {data && found.length === 0 && (
        <p className="flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-line p-6 text-sm text-muted">
          <SearchX size={16} aria-hidden="true" /> Ningún libro coincide.
          <button type="button" onClick={() => change(EMPTY)} className="font-semibold text-brand-soft hover:underline">Quitar búsqueda y filtros</button>
        </p>
      )}
      {found.length > 0 && (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-panel">
          {found.slice(0, limit).map((i) => (
            <li key={i.path}>
              <button
                type="button" disabled={busy} onClick={() => onPick(i.path)}
                className="flex w-full items-center gap-4 p-4 text-left transition-colors not-disabled:hover:bg-surface/60 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-brand-soft disabled:cursor-progress"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="font-semibold text-fg wrap-anywhere">{i.name}</span>
                    {mine.has(i.path) && <span className={badge}>Ya lo tienes</span>}
                    {here.has(i.path) && <span className={badge}>{ALREADY_HERE.replace(".", "")}</span>}
                  </span>
                  <span className="mt-0.5 block text-sm text-fg/85">{kindsLine(i)}</span>
                  <span className="mt-0.5 block text-xs text-muted">
                    {[repoOf(i.path) === "official" ? "Oficial" : i.authors, EDITION_LABEL[i.edition]].filter(Boolean).join(" · ")}
                    {i.updatedAt && <> · Actualizado el <LocalDate iso={new Date(i.updatedAt * 1000).toISOString()} withTime={false} /></>}
                  </span>
                  {failed?.path === i.path && <span role="alert" className="mt-1 block text-sm font-semibold text-brand-soft">{failed.error}</span>}
                </span>
                {opening === i.path
                  ? <span role="status" className="flex shrink-0 items-center gap-2 text-sm text-muted"><LoaderCircle size={18} className="animate-spin" aria-hidden="true" /> Abriendo…</span>
                  : <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted" />}
              </button>
            </li>
          ))}
        </ul>
      )}
      {found.length > limit && <button type="button" onClick={() => setLimit(limit + PAGE_SIZE)} className={`${secondaryButton} mx-auto mt-4`}>Ver más libros</button>}
    </div>
  );
}

// «Clases, subclases y conjuros»
function kindsLine(i: CollectionItem): string {
  const names = BOOK_CONTENTS.filter(([kind]) => i.kinds.includes(kind)).map(([, , many]) => many);
  const line = names.length > 1 ? `${names.slice(0, -1).join(", ")} y ${names.at(-1)}` : (names[0] ?? "");
  return line && line[0].toUpperCase() + line.slice(1);
}
