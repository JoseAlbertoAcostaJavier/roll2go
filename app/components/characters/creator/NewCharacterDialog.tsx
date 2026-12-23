"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { BookOpen, ChevronDown, Library, Map as MapIcon, Plus, Search, SearchX, X } from "lucide-react";
import { CORE_BOOK_KEY } from "@/lib/rules/catalog/pickBooks";
import type { BookOption } from "@/lib/rules/catalog/types";
import { BOOK_ORIGIN_LABEL, bookEdition, bookOrigin, groupBooks } from "@/lib/rules/catalog/bookGroups";
import { field, labelClass, primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import NativeSelect from "@/app/components/ui/NativeSelect";
import { useFocusTrap } from "@/app/components/ui/useFocusTrap";

// Con «Seleccionar todos» la lista de marcados se haría muy larga: se ven estos y «+N más»
const MAX_CHIPS = 8;

type Props = {
  systems: { id: string; name: string; creator: boolean }[];
  campaigns: { id: string; name: string; systemId: string; restrictBooks: boolean; allowedBooks: string[]; /** Los que comparte el director: siempre disponibles. */ sharedBooks: { id: string; name: string }[] }[];
  books: BookOption[];
  /** Abierto al cargar (`/characters?nuevo=1`, adonde lleva `/characters/new` sin sistema). */
  defaultOpen?: boolean;
};

/* «Prepara tu personaje»: elige juego y campaña (opcional). Por defecto se usa solo el Manual del Jugador 2024; con
   «Añadir otros libros de reglas» se añaden los que se marquen (en una campaña que filtra libros, solo los suyos).
   Al continuar lleva al creador con esos datos en la dirección. */
export default function NewCharacterDialog({ systems, campaigns, books, defaultOpen = false }: Props) {
  const router = useRouter();
  const uid = useId();
  const [open, setOpen] = useState(defaultOpen);
  const [systemId, setSystemId] = useState(systems.find((s) => s.creator)?.id ?? "");
  const [campaignId, setCampaignId] = useState("");
  const [filter, setFilter] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  // Antes del foco inicial: guarda el botón «Crear personaje» para devolverle el foco al cerrar
  useFocusTrap(formRef, open);

  const systemCampaigns = useMemo(() => campaigns.filter((c) => c.systemId === systemId), [campaigns, systemId]);
  const systemBooks = useMemo(() => books.filter((b) => b.systemId === systemId), [books, systemId]);
  const campaign = systemCampaigns.find((c) => c.id === campaignId);
  const campaignRestricts = campaign?.restrictBooks ?? false;
  const coreBook = systemBooks.find((b) => b.key === CORE_BOOK_KEY);
  // Los que se pueden añadir a las reglas básicas: los del sistema o, si la campaña filtra, solo los que permite
  const sharedBooks = campaign?.sharedBooks ?? [];
  const extraBooks = systemBooks.filter((b) => b.key !== CORE_BOOK_KEY && !sharedBooks.some((s) => s.id === b.id) && (!campaignRestricts || campaign!.allowedBooks.includes(b.id)));
  // Los marcados arriba y el resto por procedencia (oficiales, de terceros, SRD, los tuyos)
  const listed = groupBooks(extraBooks, picked, query);

  // Foco inicial en el título (el lector lo anuncia y ningún campo aparece «activo» sin tocarlo) y cierre con Escape
  useEffect(() => {
    if (!open) return;
    titleRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function changeSystem(id: string) {
    setSystemId(id);
    setCampaignId("");
    setPicked([]);
  }

  function changeCampaign(id: string) {
    setCampaignId(id);
    setPicked([]);
  }

  function toggleBook(id: string) {
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  }

  // Cuántos de los disponibles están marcados: todos, ninguno o algunos (la casilla «Seleccionar todos» queda a medias)
  const pickedAvailable = extraBooks.filter((b) => picked.includes(b.id)).length;
  const allPicked = extraBooks.length > 0 && pickedAvailable === extraBooks.length;
  function toggleAll() {
    setPicked(allPicked ? [] : extraBooks.map((b) => b.id));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ system: systemId });
    if (campaignId) params.set("campaign", campaignId);
    // Siempre las reglas básicas y, si se usan otros libros, los marcados que sigan disponibles
    const extra = filter ? picked.filter((id) => extraBooks.some((b) => b.id === id)) : [];
    const chosen = [...(coreBook ? [coreBook.id] : []), ...extra];
    if (chosen.length > 0) params.set("books", chosen.join(","));
    router.push(`/characters/new?${params.toString()}`);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2 rounded-md bg-brand px-4 py-2 font-heading text-sm font-bold text-white transition-all hover:bg-brand-hover"
      >
        <Plus size={16} aria-hidden="true" /> Crear personaje
      </button>

      {/* En el cuerpo de la página: dentro de un contenedor animado (el estado vacío), `position: fixed` queda atrapado en él */}
      {open && createPortal(
        <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4">
          <form
            ref={formRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${uid}-title`}
            onSubmit={submit}
            className="flex max-h-full w-full max-w-xl animate-pop flex-col overflow-hidden rounded-xl border border-line bg-overlay shadow-overlay"
          >
            <div className="border-b border-line bg-surface/50 p-6">
              <h3 id={`${uid}-title`} ref={titleRef} tabIndex={-1} className="font-heading text-2xl font-extrabold text-fg outline-none">
                Prepara tu personaje
              </h3>
              <p className="mt-1 text-sm text-muted">Elige el juego, la campaña y los libros de reglas. Después empezarás a crearlo paso a paso.</p>
            </div>

            <div className="space-y-6 overflow-y-auto p-6">
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor={`${uid}-system`} className={`${labelClass} flex items-center gap-2`}>
                  <BookOpen size={14} className="text-brand-soft" aria-hidden="true" /> Sistema de juego
                </label>
                <NativeSelect
                  id={`${uid}-system`}
                  value={systemId}
                  onChange={(e) => changeSystem(e.target.value)}
                >
                  {/* Los que tienen creador primero: el disponible no queda detrás de un «Próximamente» */}
                  {[...systems].sort((a, b) => Number(b.creator) - Number(a.creator)).map((s) => (
                    <option key={s.id} value={s.id} disabled={!s.creator}>
                      {s.name}{s.creator ? "" : " (Próximamente)"}
                    </option>
                  ))}
                </NativeSelect>
              </div>

              <div>
                <label htmlFor={`${uid}-campaign`} className={`${labelClass} flex items-center gap-2`}>
                  <MapIcon size={14} className="text-brand-soft" aria-hidden="true" /> Campaña <span className="font-normal text-muted">(opcional)</span>
                </label>
                <NativeSelect
                  id={`${uid}-campaign`}
                  value={campaignId}
                  onChange={(e) => changeCampaign(e.target.value)}
                >
                  <option value="">Sin campaña</option>
                  {systemCampaigns.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </NativeSelect>
              </div>
            </div>

            {/* Libros de reglas: lo que va siempre (las reglas básicas) y, debajo, la fila entera para añadir otros, que
                despliega su lista ahí mismo */}
            <fieldset>
              <legend className={labelClass}>Libros de reglas</legend>
              <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface/40">
                <div className="flex items-center gap-3 p-4 text-sm">
                  <Library size={18} className="shrink-0 text-muted" aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-fg">{coreBook?.name ?? "Reglas básicas"}</span>
                    <span className="block text-muted">Reglas básicas: se usan siempre.</span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    {coreBook && <BookTags book={coreBook} />}
                    <span className="rounded-full border border-line-strong px-2 py-0.5 text-xs font-bold text-muted">Incluido</span>
                  </span>
                </div>

                {sharedBooks.length > 0 && (
                  <div className="flex items-center gap-3 p-4 text-sm">
                    <Library size={18} className="shrink-0 text-muted" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-fg wrap-anywhere">{sharedBooks.map((b) => b.name).join(", ")}</span>
                      <span className="block text-muted">{sharedBooks.length === 1 ? "Lo añade" : "Los añade"} el director de la campaña.</span>
                    </span>
                    <span className="shrink-0 rounded-full border border-line-strong px-2 py-0.5 text-xs font-bold text-muted">Incluido</span>
                  </div>
                )}

                <label className="flex cursor-pointer items-center gap-3 p-4 text-sm transition-colors hover:bg-surface/60 has-disabled:cursor-not-allowed has-disabled:opacity-60 has-disabled:hover:bg-transparent">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-fg">Añadir otros libros de reglas</span>
                    <span className="block text-muted">
                      {extraBooks.length === 0
                        ? (campaignRestricts ? "Esta campaña solo permite las reglas básicas." : "No tienes otros libros para este juego.")
                        : campaignRestricts ? "Esta campaña solo permite algunos: elige entre ellos." : "Más especies, clases, trasfondos y dotes."}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    role="switch"
                    checked={filter && extraBooks.length > 0}
                    disabled={extraBooks.length === 0}
                    onChange={(e) => setFilter(e.target.checked)}
                    className="peer sr-only"
                  />
                  {/* Interruptor dibujado; el foco del teclado se ve en él */}
                  <span aria-hidden="true" className="relative h-6 w-11 shrink-0 rounded-full border border-line-strong bg-panel transition-colors peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft after:absolute after:left-0.5 after:top-0.5 after:size-4.5 after:rounded-full after:bg-muted after:transition-transform after:content-[''] peer-checked:after:translate-x-5 peer-checked:after:bg-white" />
                </label>

                {filter && extraBooks.length > 0 && (
                  <div className="animate-fade-in space-y-3 p-3" role="group" aria-label="Libros adicionales">
                    {extraBooks.length > 6 && (
                      <div className="relative">
                        <Search size={16} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                        <input
                          type="search"
                          value={query}
                          onChange={(e) => setQuery(e.target.value)}
                          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
                          placeholder="Buscar libro por nombre o sigla"
                          aria-label="Buscar libro"
                          className={`${field} pl-9`}
                        />
                      </div>
                    )}
                    <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md border border-line bg-panel/60 px-2 py-1.5 text-sm transition-colors hover:bg-surface/60">
                      <input
                        type="checkbox"
                        checked={allPicked}
                        ref={(el) => { if (el) el.indeterminate = pickedAvailable > 0 && !allPicked; }}
                        onChange={toggleAll}
                        className="size-4 shrink-0 accent-brand"
                      />
                      <span className="min-w-0 flex-1 font-semibold text-fg">Seleccionar todos</span>
                      <span className="shrink-0 text-xs text-muted">{extraBooks.length} libros</span>
                    </label>
                    {/* Lo marcado, siempre arriba: se ve y se quita sin buscarlo en su grupo */}
                    {listed.selected.length > 0 && (
                      <div>
                        <p className="px-1 text-xs font-semibold text-muted">Seleccionados ({listed.selected.length})</p>
                        <ul className="mt-1.5 flex flex-wrap gap-1.5" aria-label="Libros seleccionados">
                          {listed.selected.slice(0, MAX_CHIPS).map((b) => (
                            <li key={b.id}>
                              <button
                                type="button"
                                onClick={() => toggleBook(b.id)}
                                aria-label={`Quitar ${b.name}`}
                                className="flex min-h-8 items-center gap-1.5 rounded-full border border-brand/60 bg-brand/10 py-1 pl-3 pr-2 text-xs font-semibold text-fg transition-colors hover:border-brand"
                              >
                                {b.name} <X size={12} aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                          {listed.selected.length > MAX_CHIPS && (
                            <li className="flex min-h-8 items-center px-2 text-xs font-semibold text-muted">+{listed.selected.length - MAX_CHIPS} más</li>
                          )}
                        </ul>
                      </div>
                    )}
                    {listed.groups.map((g) => (
                      <BookGroup
                        key={g.origin}
                        title={g.label}
                        books={g.books}
                        pickedCount={g.picked}
                        picked={picked}
                        onToggle={toggleBook}
                        // Con pocos libros o al buscar, todo a la vista; si no, los grupos plegados para no hacer una lista larga
                        open={!!query.trim() || extraBooks.length <= 8 || listed.groups.length === 1}
                      />
                    ))}
                    {query.trim() && listed.matches === 0 && (
                      <p className="flex items-center gap-2 px-1 text-sm text-muted"><SearchX size={16} aria-hidden="true" /> Ningún libro coincide.</p>
                    )}
                  </div>
                )}
              </div>
              {filter && extraBooks.length > 0 && (
                <p aria-live="polite" className="mt-2 text-xs text-muted">
                  {picked.length === 0 ? "Marca al menos uno o se usarán solo las reglas básicas." : `${picked.length} ${picked.length === 1 ? "libro añadido" : "libros añadidos"}.`}
                </p>
              )}
            </fieldset>

            </div>

            <div className="flex flex-wrap justify-end gap-3 border-t border-line bg-surface/50 p-4">
              <button type="button" onClick={() => setOpen(false)} className={secondaryButton}>Cancelar</button>
              <button type="submit" disabled={!systemId} className={primaryButton}>Continuar</button>
            </div>
          </form>
        </div>,
        document.body,
      )}
    </>
  );
}

// Edición (2024 o 2014) de un libro, como etiqueta discreta (la procedencia ya la dice su grupo)
function BookTags({ book }: { book: BookOption }) {
  const edition = bookEdition(book);
  return (
    <>
      {edition && (
        <span
          title={edition === "2024" ? "Pensado para las reglas de 2024" : "De las reglas de 2014"}
          className={`rounded-md px-1.5 py-0.5 text-xs font-bold leading-none ${edition === "2024" ? "bg-brand text-white" : "border border-line-strong text-muted"}`}
        >
          {edition}
        </span>
      )}
      <span className="sr-only">{BOOK_ORIGIN_LABEL[bookOrigin(book)]}</span>
    </>
  );
}

// Un grupo de libros con casillas, plegable; en su cabecera, cuántos tiene y cuántos hay marcados
function BookGroup({ title, books, pickedCount, picked, onToggle, open }: {
  title: string;
  books: BookOption[];
  pickedCount: number;
  picked: string[];
  onToggle: (id: string) => void;
  open: boolean;
}) {
  return (
    // `key` con el estado inicial: al buscar se vuelven a abrir
    <details key={String(open)} open={open} className="group/books">
      <summary className="flex min-h-9 cursor-pointer list-none items-center gap-2 rounded-md px-1 text-xs font-semibold text-muted hover:text-fg [&::-webkit-details-marker]:hidden">
        <ChevronDown size={14} aria-hidden="true" className="shrink-0 -rotate-90 transition-transform group-open/books:rotate-0" />
        {title} <span className="font-normal">({books.length}{pickedCount > 0 ? ` · ${pickedCount} ${pickedCount === 1 ? "marcado" : "marcados"}` : ""})</span>
      </summary>
      <ul className="mt-1 space-y-0.5">
        {books.map((b) => (
          <li key={b.id}>
            <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-surface/60">
              <input type="checkbox" checked={picked.includes(b.id)} onChange={() => onToggle(b.id)} className="size-4 shrink-0 accent-brand" />
              <span className="min-w-0 flex-1 text-fg">{b.name}</span>
              <span className="flex shrink-0 items-center gap-1.5"><BookTags book={b} /></span>
            </label>
          </li>
        ))}
      </ul>
    </details>
  );
}
