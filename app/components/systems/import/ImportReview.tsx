"use client";

import { useState, type RefObject } from "react";
import { ChevronDown, Info, LoaderCircle, Search, TriangleAlert } from "lucide-react";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { badge, card, cardTitle, field, labelClass, primaryButton } from "@/app/components/ui/formStyles";
import { BOOK_CONTENTS, EDITION_LABEL } from "@/lib/rules/catalog/bookCatalog";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { ImportPreview, PreviewUnit, UnitState } from "@/lib/shared/bookImport";
import { filterUnits, initialSelection, selectionSummary, setUnits, toggleUnit } from "@/lib/shared/importSelection";

export type ImportChoice = { name: string; edition: BookEdition; selected: string[]; useNew: string[] };

const STATE_LABEL: Record<UnitState, string> = { new: "Nuevo", changed: "Cambia", conflict: "Lo has editado", same: "Igual", blocked: "No se puede" };
const MAX_NAME = 120;
const number = (n: number) => n.toLocaleString("es-ES");
const KIND_NAME: Record<string, string> = { ...Object.fromEntries(BOOK_CONTENTS.map(([kind, one]) => [kind, one])), classFeature: "rasgo de clase", subclassFeature: "rasgo de subclase" };

/* Lo que trae un archivo de 5etools: dónde guardarlo y qué importar, por tipos y con buscador. */
export default function ImportReview({ preview, target, titleRef, busy, error, onTarget, onSave }: {
  preview: ImportPreview;
  /** Libro de destino; vacío, uno nuevo. */
  target: string;
  titleRef: RefObject<HTMLHeadingElement | null>;
  busy: "analyze" | "save" | null;
  error: string;
  onTarget: (bookId: string) => void;
  onSave: (choice: ImportChoice) => void;
}) {
  const { units, sources, books, problems } = preview;
  const book = books.find((b) => b.id === target);
  const [name, setName] = useState((sources[0]?.name ?? "").slice(0, MAX_NAME));
  const [edition, setEdition] = useState<BookEdition>(preview.edition ?? "2014");
  const [selected, setSelected] = useState(() => initialSelection(units));
  const [useNew, setUseNew] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<Set<string>>(() => new Set(units.length <= 30 ? units.map((u) => u.kind) : []));
  const total = selectionSummary(units, selected);
  const authors = [...new Set(sources.flatMap((s) => s.authors))];
  const groups = BOOK_CONTENTS.flatMap(([kind, , many]) => {
    const all = units.filter((u) => u.kind === kind);
    const shown = filterUnits(all, q, kind);
    return shown.length ? [{ kind, label: many[0].toUpperCase() + many.slice(1), all, shown }] : [];
  });

  const notices = [
    preview.officialSource && `Es contenido de «${preview.officialSource}», un libro oficial. Tu copia será siempre privada.`,
    book && book.visibility !== "private" && `«${book.name}» pasará a ser privado, como todo libro con contenido importado.`,
    "Los rasgos con mecánicas que la ficha no conoce llegan solo como texto, en el idioma del archivo.",
    preview.missing > 0 && `Nombra ${number(preview.missing)} ${preview.missing === 1 ? "cosa que no está" : "cosas que no están"} en Roll2Go: ${preview.missing === 1 ? "saldrá" : "saldrán"} solo con su nombre.`,
  ].filter((n): n is string => !!n);

  function submit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!busy && total.units) onSave({ name, edition, selected: [...selected], useNew: [...useNew].filter((k) => selected.has(k)) });
  }

  return (
    <form onSubmit={submit} aria-busy={!!busy} className="space-y-6">
      <section className={card} aria-labelledby="import-review">
        <h2 id="import-review" ref={titleRef} tabIndex={-1} className={`${cardTitle} wrap-anywhere focus:outline-none`}>
          {sources.map((s) => s.name).join(", ") || preview.fileName}
        </h2>
        <p className="mb-5 text-sm text-muted">
          {[authors.length > 0 && `De ${authors.join(", ")}`, `${number(units.length)} ${units.length === 1 ? "elemento" : "elementos"}`, preview.edition ? EDITION_LABEL[preview.edition] : "No dice para qué reglas es"].filter(Boolean).join(" · ")}
        </p>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="import-target" className={labelClass}>Guardar en</label>
            <NativeSelect id="import-target" value={target} disabled={!!busy} filled onChange={(e) => onTarget(e.target.value)}>
              <option value="">Un libro nuevo</option>
              {books.map((b) => <option key={b.id} value={b.id} disabled={!!b.edition && !!preview.edition && b.edition !== preview.edition}>{b.name}{b.edition ? ` (${b.edition})` : ""}</option>)}
            </NativeSelect>
          </div>
          {!book?.edition && (
            <div>
              <label htmlFor="import-edition" className={labelClass}>Reglas</label>
              <NativeSelect id="import-edition" value={edition} disabled={!!busy} filled onChange={(e) => setEdition(e.target.value as BookEdition)}>
                <option value="2024">{EDITION_LABEL[2024]}</option>
                <option value="2014">{EDITION_LABEL[2014]}</option>
              </NativeSelect>
            </div>
          )}
          {!book && (
            <div className="sm:col-span-2">
              <label htmlFor="import-name" className={labelClass}>Nombre del libro</label>
              <input id="import-name" type="text" required maxLength={MAX_NAME} value={name} disabled={!!busy} onChange={(e) => setName(e.target.value)} className={field} />
            </div>
          )}
        </div>
        <ul className="mt-5 space-y-1.5 text-sm text-fg/85">
          {notices.map((n) => <li key={n} className="flex gap-2"><Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted" /> {n}</li>)}
        </ul>
      </section>

      <section className={card} aria-labelledby="import-what">
        <h2 id="import-what" className={cardTitle}>Qué importar</h2>
        <div className="relative mb-4">
          <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input type="search" aria-label="Buscar en el archivo" placeholder="Buscar por nombre" value={q} onChange={(e) => setQ(e.target.value)} className={`${field} pl-9`} />
        </div>
        {groups.length === 0 && <p className="text-sm text-muted">{units.length ? "Nada coincide con la búsqueda." : "No hay nada que se pueda importar."}</p>}
        <div className="divide-y divide-line">
          {groups.map(({ kind, label, all, shown }) => {
            const can = shown.filter((u) => u.state !== "blocked");
            const on = shown.filter((u) => selected.has(u.key)).length;
            // Con una búsqueda se abren solos los que tienen algo
            const isOpen = open.has(kind) || !!q.trim();
            return (
              <div key={kind} className="py-2">
                <div className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox" className="size-4 shrink-0 accent-brand" disabled={!can.length || !!busy} checked={can.length > 0 && on === can.length}
                    ref={(el) => { if (el) el.indeterminate = on > 0 && on < can.length; }} aria-label={`Marcar ${q.trim() ? "lo encontrado en" : "todo en"} ${label}`}
                    onChange={() => setSelected(setUnits(units, selected, can.map((u) => u.key), on < can.length))}
                  />
                  <h3 className="grow">
                    <button
                      type="button" aria-expanded={isOpen} aria-controls={`import-${kind}`} className="flex min-h-11 w-full items-center justify-between gap-3 text-left font-semibold text-fg hover:text-brand-soft"
                      onClick={() => setOpen((o) => { const next = new Set(o); if (!next.delete(kind)) next.add(kind); return next; })}
                    >
                      <span>{label} <span className="font-normal text-muted">{number(all.filter((u) => selected.has(u.key)).length)} de {number(all.length)}</span></span>
                      <ChevronDown size={18} aria-hidden="true" className={`shrink-0 text-muted transition-transform ${isOpen ? "rotate-180" : ""}`} />
                    </button>
                  </h3>
                </div>
                <ul id={`import-${kind}`} hidden={!isOpen} className="mb-2 gap-x-8 pl-7 md:columns-2">
                  {isOpen && shown.map((u) => (
                    <UnitRow
                      key={u.key} unit={u} checked={selected.has(u.key)} replace={useNew.has(u.key)} disabled={!!busy}
                      onToggle={() => setSelected(toggleUnit(units, selected, u.key))}
                      onReplace={() => setUseNew((s) => { const next = new Set(s); if (!next.delete(u.key)) next.add(u.key); return next; })}
                    />
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
        {problems.length > 0 && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold text-fg">
              <TriangleAlert size={16} aria-hidden="true" className="mr-1.5 inline text-muted" />
              {problems.length === 1 ? "1 elemento no se puede importar" : `${number(problems.length)} elementos no se pueden importar`}
            </summary>
            <ul className="mt-2 max-h-80 space-y-1 overflow-y-auto pl-6 text-muted">
              {problems.map((p, i) => <li key={i} className="wrap-anywhere"><span className="text-fg">{p.name}</span>{KIND_NAME[p.kind] && ` (${KIND_NAME[p.kind]})`}: {p.reason}</li>)}
            </ul>
          </details>
        )}
        {preview.ignored.length > 0 && (
          <p className="mt-4 text-sm text-muted">Roll2Go no usa esto y se deja fuera: {preview.ignored.map((x) => `${x.label.toLowerCase()} (${number(x.count)})`).join(", ")}.</p>
        )}
      </section>

      {error && <p role="alert" className="text-sm font-semibold text-brand-soft">{error}</p>}
      <div className="flex flex-wrap items-center justify-end gap-4">
        <p aria-live="polite" className="text-sm text-muted">
          {busy === "analyze" ? "Revisando el archivo…" : total.units ? `${number(total.entries)} entradas, con sus rasgos y legados` : "Marca al menos una cosa para importar."}
        </p>
        <button type="submit" disabled={!!busy || !total.units || (!book && !name.trim())} className={primaryButton}>
          {busy === "save" && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />}
          {busy === "save" ? "Importando…" : `Importar ${number(total.units)} ${total.units === 1 ? "elemento" : "elementos"}`}
        </button>
      </div>
    </form>
  );
}

function UnitRow({ unit: u, checked, replace, disabled, onToggle, onReplace }: {
  unit: PreviewUnit; checked: boolean; replace: boolean; disabled: boolean; onToggle: () => void; onReplace: () => void;
}) {
  const blocked = u.state === "blocked";
  const notes = [...(u.reason ? [u.reason] : []), ...u.notes];
  return (
    <li className="break-inside-avoid py-1 text-sm [contain-intrinsic-size:auto_2rem] [content-visibility:auto]">
      <label className={`flex items-start gap-2.5 ${blocked ? "text-muted" : "cursor-pointer"}`}>
        <input type="checkbox" checked={checked} disabled={blocked || disabled} onChange={onToggle} className="mt-0.5 size-4 shrink-0 accent-brand" />
        <span className="min-w-0 wrap-anywhere">
          {u.name}
          {u.detail && <span className="text-muted"> · {u.detail}</span>}
          {u.state !== "new" && <span className={`${badge} ml-2`}>{STATE_LABEL[u.state]}</span>}
          {notes.map((n) => <span key={n} className="block text-xs text-muted">{n}</span>)}
        </span>
      </label>
      {u.state === "conflict" && checked && (
        <label className="ml-6.5 mt-1 flex cursor-pointer items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={replace} disabled={disabled} onChange={onReplace} className="size-3.5 accent-brand" /> Usar la nueva y perder mis cambios
        </label>
      )}
    </li>
  );
}
