"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, Filter, LoaderCircle, Minus, Plus, Search, X } from "lucide-react";
import Bbcode from "@/app/components/ui/Bbcode";
import MaskIcon from "@/app/components/ui/MaskIcon";
import { field, ghostButton, primaryButton, secondaryButton, secondaryButtonSm } from "@/app/components/ui/formStyles";
import { activeItemFilters, filterItemRows, ITEM_KINDS, itemRowTags, NO_ITEM_FILTERS, type ItemFilters, type ItemRow } from "@/lib/rules/catalog/itemRows";
import { MAX_ADD, MAX_ITEM_NAME, MAX_ITEM_NOTES, MAX_ITEM_WEIGHT, MAX_QUANTITY, type NewItem } from "@/lib/rules/dnd2024/sheet/edits";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { DAMAGE_TYPE_NAMES, rarityName } from "@/lib/rules/dnd2024/sheet/labels";
import { fmt } from "./InventoryTable";
import { switchThumb, switchTrack } from "./statUi";

// Filas que se pintan de una vez (el catálogo entero son más de mil)
const PAGE = 60;
// Seleccionados a la vista en el pie sin desplegarlo
const SHOWN = 2;
const smallLabel = "mb-1 block text-xs font-semibold text-muted";
const input = `${field} mt-1 py-1.5! text-sm`;
const step = "flex size-7 items-center justify-center bg-panel-raised text-fg transition-colors enabled:hover:bg-line disabled:opacity-40";
const RARITY_CLASS: Record<string, string> = {
  common: "border-line-strong text-fg", uncommon: "border-success text-success", rare: "border-[#5b9be0] text-[#8bbcf0]",
  "very rare": "border-[#a274e0] text-[#c3a3f0]", legendary: "border-warning text-warning", artifact: "border-brand-soft text-brand-soft",
};

type Props = {
  /** Se ofrecen los libros de este personaje, que calcula el servidor. */
  characterId: string;
  /** Claves de los objetos que ya lleva. */
  owned: ReadonlySet<string>;
  /** Devuelve un mensaje de error o null si se añadieron. */
  onAdd: (items: NewItem[]) => Promise<string | null>;
  onClose: () => void;
  /** Botón que abrió la ventana; recibe el foco al cerrarla. */
  opener: HTMLElement | null;
};

/* Ventana «Añadir objetos», como la de Roll20: la lista del catálogo con buscador y filtros, en la que se marcan varios con
   su cantidad y se añaden de una vez; o un objeto personalizado. Lo que el personaje ya lleva se suma a su línea. */
export default function AddItemsDialog({ characterId, owned, onAdd, onClose, opener }: Props) {
  const uid = useId();
  const box = useRef<HTMLDivElement>(null);
  const [custom, setCustom] = useState(false);
  const [rows, setRows] = useState<ItemRow[] | null>(null);
  const [loadError, setLoadError] = useState("");
  const [q, setQ] = useState("");
  const [filters, setFilters] = useState<ItemFilters>(NO_ITEM_FILTERS);
  const [filtering, setFiltering] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  /** Marcados y cantidad de cada uno, por `refKey`. */
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  /** Selección del pie, desplegada. */
  const [expanded, setExpanded] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let stale = false;
    fetch(`/api/rules/items?character=${encodeURIComponent(characterId)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error();
        const data = await res.json();
        if (!stale) setRows(data.items as ItemRow[]);
      })
      .catch(() => !stale && setLoadError("No se pudo cargar el catálogo de objetos."));
    return () => { stale = true; };
  }, [characterId]);

  useEffect(() => {
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    box.current?.querySelector<HTMLElement>("input")?.focus();
    return () => {
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  // Escape cierra el panel de filtros o la ventana, y Tab no sale de ella
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.defaultPrevented) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (filtering) setFiltering(false);
      else onClose();
    } else if (e.key === "Tab" && box.current) {
      const items = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select, textarea")];
      const [first, last] = [items[0], items[items.length - 1]];
      const at = document.activeElement;
      if (e.shiftKey ? at === first || at === box.current : at === last) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  }

  async function add(items: NewItem[]) {
    setBusy(true);
    setError("");
    const message = await onAdd(items);
    setBusy(false);
    if (message) setError(message);
    else onClose();
  }

  const list = rows ? filterItemRows(rows, q, filters, owned) : [];
  const filter = (patch: Partial<ItemFilters>) => {
    setFilters({ ...filters, ...patch });
    setLimit(PAGE);
  };
  const toggle = (key: string) => {
    const next = new Set(picked);
    if (!next.delete(key)) next.add(key);
    setPicked(next);
  };
  const mode = (value: boolean) => {
    setCustom(value);
    setFiltering(false);
    setError("");
  };
  const filtered = activeItemFilters(filters);
  const chosen = (rows ?? []).filter((r) => picked.has(refKey(r.ref)));
  const tab = (on: boolean) =>
    `rounded-md border px-3 py-1.5 text-sm font-semibold transition-colors ${on ? "border-brand bg-brand/10 text-fg" : "border-line text-muted hover:border-line-strong hover:text-fg"}`;

  return createPortal(
    <div
      className="fixed inset-0 z-60 flex animate-fade-in items-center justify-center bg-black/70 p-2 sm:p-4 print:hidden"
      // Pulsar fuera cierra solo si no se pierde nada
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === e.currentTarget && picked.size === 0 && !custom) onClose();
      }}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className={`flex max-h-full w-full max-w-5xl animate-pop flex-col rounded-xl border border-line bg-panel shadow-overlay outline-none ${custom ? "" : "h-[52rem]"}`}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-4 py-3 sm:px-5">
          <h3 id={`${uid}-title`} className="font-heading text-xl font-bold">Añadir objetos</h3>
          <div className="flex gap-2">
            <button type="button" className={tab(!custom)} aria-pressed={!custom} onClick={() => mode(false)}>Del catálogo</button>
            <button type="button" className={tab(custom)} aria-pressed={custom} onClick={() => mode(true)}>Personalizado</button>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar" className="ml-auto rounded-md p-1.5 text-muted transition-colors hover:text-fg">
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        {custom ? <CustomForm busy={busy} error={error} onCancel={onClose} onSubmit={(item) => void add([item])} /> : (
          <>
            <div className="px-4 pt-3 sm:px-5">
              <div className="relative">
                <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text" value={q} aria-label="Buscar objetos" placeholder="Buscar objetos" className={`${field} px-10! focus:border-fg!`}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setLimit(PAGE);
                  }}
                />
                <button
                  type="button" aria-label={filtered ? `Filtrar objetos (${filtered} puestos)` : "Filtrar objetos"} title="Filtrar" aria-expanded={filtering} onClick={() => setFiltering((f) => !f)}
                  className={`absolute right-1 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md transition-colors hover:text-fg ${filtered ? "text-brand-soft" : "text-muted"}`}
                >
                  <Filter size={18} aria-hidden="true" className={filtered ? "fill-current" : ""} />
                </button>
                {filtering && (
                  <FilterPanel rows={rows ?? []} filters={filters} onChange={filter} onClear={() => filter(NO_ITEM_FILTERS)} onClose={() => setFiltering(false)} />
                )}
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
              {loadError && <p role="alert" className="text-sm text-danger">{loadError}</p>}
              {!rows && !loadError && (
                <p role="status" className="flex items-center gap-2 text-sm text-muted">
                  <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> Cargando objetos…
                </p>
              )}
              {rows && list.length === 0 && <p className="text-sm text-muted">Ningún objeto coincide.</p>}
              <ul className="space-y-2">
                {list.slice(0, limit).map((r) => {
                  const key = refKey(r.ref);
                  return (
                    <PickRow
                      characterId={characterId}
                      key={key} row={r} checked={picked.has(key)} full={picked.size >= MAX_ADD} quantity={quantities[key] ?? 1}
                      owned={owned.has(r.ref.key)}
                      onToggle={() => toggle(key)}
                      onQuantity={(n) => setQuantities({ ...quantities, [key]: n })}
                    />
                  );
                })}
              </ul>
              {list.length > limit && (
                <button type="button" onClick={() => setLimit(limit + PAGE)} className={`${secondaryButtonSm} mx-auto mt-3`}>
                  Mostrar más ({list.length - limit})
                </button>
              )}
            </div>

            <div className="flex items-start gap-3 border-t border-line px-4 py-2.5 sm:px-5">
              <span className="shrink-0 py-1 text-sm font-semibold" aria-live="polite">Selección: ({chosen.length})</span>
              <ul className={`flex min-w-0 flex-1 flex-wrap gap-x-4 py-1 text-sm ${expanded ? "max-h-28 gap-y-1.5 overflow-y-auto" : ""}`}>
                {(expanded ? chosen : chosen.slice(0, SHOWN)).map((r) => {
                  const name = r.nameEs ?? r.name;
                  return (
                    <li key={refKey(r.ref)} className={`flex min-w-0 items-center gap-1 ${expanded ? "" : "max-w-48 max-sm:not-first:hidden"}`}>
                      <span className="truncate">{name}</span>
                      <button type="button" aria-label={`Quitar ${name} de la selección`} onClick={() => toggle(refKey(r.ref))} className="relative text-muted after:absolute after:-inset-1.5 after:content-[''] hover:text-fg">
                        <X size={15} aria-hidden="true" />
                      </button>
                    </li>
                  );
                })}
                {!expanded && chosen.length > 1 && <li aria-hidden="true" className={chosen.length > SHOWN ? "" : "sm:hidden"}>…</li>}
              </ul>
              <button type="button" disabled={chosen.length === 0} onClick={() => setPicked(new Set())} className={`${secondaryButtonSm} shrink-0 py-1!`}>Quitar todo</button>
              {chosen.length > 1 && (
                <button type="button" aria-expanded={expanded} aria-label="Ver toda la selección" onClick={() => setExpanded((x) => !x)} className={`rounded-md p-1 text-muted transition-colors hover:text-fg ${chosen.length > SHOWN ? "" : "sm:hidden"}`}>
                  <ChevronDown size={18} aria-hidden="true" className={`transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-4 py-3 sm:px-5">
              {error && <p role="alert" className="mr-auto text-sm text-danger">{error}</p>}
              <button type="button" onClick={onClose} className={secondaryButton}>Cancelar</button>
              <button
                type="button" disabled={busy || chosen.length === 0} className={primaryButton}
                onClick={() => void add(chosen.map((r) => ({ ref: r.ref, quantity: quantities[refKey(r.ref)] ?? 1 })))}
              >
                {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Añadir objetos ({chosen.length})
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}

function PickRow({ row: r, characterId, checked, full, quantity, owned, onToggle, onQuantity }: {
  row: ItemRow; characterId: string; checked: boolean; full: boolean; quantity: number; owned: boolean; onToggle: () => void; onQuantity: (n: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = r.nameEs ?? r.name;
  return (
    <li className={`rounded-md border transition-colors ${checked ? "border-brand bg-brand/5" : "border-line bg-surface/40"}`}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2 lg:grid lg:grid-cols-[minmax(0,1fr)_4rem_5.5rem_6.5rem_5.75rem_10.5rem_1.75rem]">
        <label className="flex min-w-0 basis-full cursor-pointer items-center gap-3">
          <input type="checkbox" checked={checked} disabled={!checked && full} onChange={onToggle} className="peer sr-only" />
          <span aria-hidden="true" className="grid size-5 shrink-0 place-items-center rounded-sm border border-brand text-transparent peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-soft peer-disabled:opacity-40">
            <Check size={14} strokeWidth={3} />
          </span>
          {/* Logo de D&D y, si el objeto es de las reglas de 2024, su sello */}
          <span className="flex w-10 shrink-0 flex-col items-center gap-0.5">
            <MaskIcon src="/assets/systems/logos/dnd.svg" size={22} className="text-muted" />
            {r.is2024 && <span className="rounded-sm bg-brand px-1 text-xs font-bold leading-4 text-white">2024</span>}
          </span>
          <span className="min-w-0">
            <span className="block font-semibold leading-snug text-fg">{name}</span>
            <span className="block text-xs text-muted">
              {r.bookName}
              {owned && <span className="ml-1.5 font-semibold text-success">Ya lo llevas</span>}
            </span>
          </span>
        </label>
        <span className="text-sm text-fg lg:text-right">{r.weight > 0 ? `${fmt(r.weight)} lb` : "—"}</span>
        <span className="text-sm text-fg lg:text-right">{r.value > 0 ? `${fmt(r.value / 100)} po` : "—"}</span>
        <span className={r.rarity ? "lg:text-center" : "max-lg:hidden"}>
          {r.rarity && (
            <span className={`inline-block whitespace-nowrap rounded-sm border px-1.5 py-px text-xs font-semibold ${RARITY_CLASS[r.rarity] ?? "border-line-strong text-fg"}`}>{rarityName(r.rarity)}</span>
          )}
        </span>
        <span className="inline-flex items-center justify-self-start overflow-hidden rounded-md border border-line">
          <button type="button" className={step} disabled={quantity <= 1} aria-label={`Una unidad menos de ${name}`} onClick={() => onQuantity(quantity - 1)}>
            <Minus size={14} aria-hidden="true" />
          </button>
          <span className="w-8 text-center text-sm font-semibold">{quantity}</span>
          <button type="button" className={step} disabled={quantity >= MAX_QUANTITY} aria-label={`Una unidad más de ${name}`} onClick={() => onQuantity(quantity + 1)}>
            <Plus size={14} aria-hidden="true" />
          </button>
        </span>
        <span className="flex flex-wrap gap-1">
          {itemRowTags(r).map((t) => <span key={t} className="rounded-sm bg-surface-inset px-1.5 py-0.5 text-xs font-semibold text-fg">{t}</span>)}
        </span>
        <button
          type="button" aria-expanded={open} aria-label={`Descripción de ${name}`} onClick={() => setOpen((o) => !o)}
          className="rounded-md p-1 text-muted transition-colors hover:text-fg max-lg:ml-auto"
        >
          <ChevronDown size={18} aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && <Description row={r} characterId={characterId} />}
    </li>
  );
}

// La descripción se pide al desplegar la fila
function Description({ row, characterId }: { row: ItemRow; characterId: string }) {
  const [text, setText] = useState<string | null>(null);
  const { book, key } = row.ref;
  useEffect(() => {
    let stale = false;
    fetch(`/api/rules/entries/${encodeURIComponent(book)}/${encodeURIComponent(key)}?character=${encodeURIComponent(characterId)}`)
      .then(async (res) => {
        const entry = res.ok ? (await res.json()).entry : null;
        if (!stale) setText(entry ? entry.descriptionEs || entry.description || "Sin descripción." : "No se pudo cargar la descripción.");
      })
      .catch(() => !stale && setText("No se pudo cargar la descripción."));
    return () => { stale = true; };
  }, [book, key, characterId]);
  return (
    <div className="border-t border-line px-3 py-2">
      {text === null ? <p className="text-sm text-muted">Cargando…</p> : <Bbcode source={text} className="text-sm" />}
    </div>
  );
}

const FILTER_GROUPS: { title: string; id: "is2024" | "attunement" | "charges"; yes: string; no: string }[] = [
  { title: "Edición", id: "is2024", yes: "Solo 2024", no: "Solo 2014" },
  { title: "Sintonización", id: "attunement", yes: "La requiere", no: "No la requiere" },
  { title: "Usos y cargas", id: "charges", yes: "Con usos o cargas", no: "Sin usos ni cargas" },
];

function FilterPanel({ rows, filters, onChange, onClear, onClose }: {
  rows: ItemRow[]; filters: ItemFilters; onChange: (patch: Partial<ItemFilters>) => void; onClear: () => void; onClose: () => void;
}) {
  const option = (on: boolean) =>
    `rounded-md border px-2.5 py-1.5 text-sm font-semibold transition-colors ${on ? "border-brand bg-brand/10 text-fg" : "border-line-strong text-muted hover:text-fg"}`;
  const select = `${field} mt-1 py-1.5! text-sm`;
  // Solo lo que hay en la lista (libros, dados y tipos de daño con algún objeto); con una sola opción no hay nada que filtrar
  const present = (get: (r: ItemRow) => string | null) => new Set(rows.map(get).filter((v): v is string => v !== null));
  const damage = present((r) => r.damageType);
  const rarities = present((r) => r.rarity);
  const kinds = new Set(rows.flatMap((r) => r.kinds));
  const subs = ITEM_KINDS.find((k) => k.id === filters.kind)?.subs;
  const choice = (id: "book" | "kind" | "sub" | "rarity" | "damageType" | "die", label: string, any: string, options: { id: string; label: string }[]) => options.length > 1 && (
    <label className="block text-xs font-semibold text-muted">{label}
      <select
        value={filters[id] ?? ""} className={select}
        onChange={(e) => onChange({ [id]: e.target.value || null, ...(id === "kind" ? { sub: null } : {}) })}
      >
        <option value="">{any}</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
    </label>
  );
  return (
    <div role="group" aria-label="Filtros" className="absolute right-0 top-full z-10 mt-2 max-h-[min(38rem,60dvh)] w-[30rem] max-w-full animate-pop space-y-4 overflow-y-auto rounded-lg border border-line-strong bg-overlay p-4 shadow-overlay">
      <div className="flex items-center gap-2">
        <h4 className="flex-1 font-heading text-lg font-bold">Filtrar objetos</h4>
        <button type="button" onClick={onClear} className={secondaryButtonSm}>Limpiar</button>
        <button type="button" onClick={onClose} aria-label="Cerrar los filtros" className="rounded-md p-1 text-muted hover:text-fg"><X size={18} aria-hidden="true" /></button>
      </div>
      <label className="flex cursor-pointer items-center gap-3 text-sm">
        <span className={switchTrack}>
          <input type="checkbox" className="peer sr-only" checked={filters.excludeOwned} onChange={(e) => onChange({ excludeOwned: e.target.checked })} />
          <span aria-hidden="true" className={switchThumb} />
        </span>
        Ocultar lo que ya llevo
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {choice("kind", "Tipo de objeto", "Todos", ITEM_KINDS.filter((k) => kinds.has(k.id)))}
        {subs && choice("sub", "Subtipo", "Todos", subs)}
        {choice("rarity", "Rareza", "Todas", [{ id: "none", label: "No mágico" }, ...Object.keys(RARITY_CLASS).filter((r) => rarities.has(r)).map((r) => ({ id: r, label: rarityName(r) }))])}
        {choice("book", "Libro de origen", "Todos", [...present((r) => r.bookName)].sort((a, b) => a.localeCompare(b, "es")).map((b) => ({ id: b, label: b })))}
        {choice("damageType", "Tipo de daño", "Todos", Object.entries(DAMAGE_TYPE_NAMES).filter(([id]) => damage.has(id)).map(([id, label]) => ({ id, label })))}
        {choice("die", "Dado de daño", "Todos", [...present((r) => r.die)].sort((a, b) => Number(a.slice(1)) - Number(b.slice(1))).map((d) => ({ id: d, label: d })))}
      </div>
      {FILTER_GROUPS.map((g) => (
        <div key={g.id}>
          <p className={smallLabel}>{g.title}</p>
          <div className="flex flex-wrap gap-2">
            {([[true, g.yes], [false, g.no]] as const).map(([value, text]) => (
              <button
                key={text} type="button" aria-pressed={filters[g.id] === value} className={option(filters[g.id] === value)}
                onClick={() => onChange({ [g.id]: filters[g.id] === value ? null : value })}
              >
                {text}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function CustomForm({ busy, error, onSubmit, onCancel }: { busy: boolean; error: string; onSubmit: (item: NewItem) => void; onCancel: () => void }) {
  const [v, setV] = useState({ name: "", section: "other", quantity: "1", weight: "0", notes: "" });
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setV({ ...v, [k]: e.target.value });
  const total = (Number(v.quantity) || 0) * (Number(v.weight) || 0);
  return (
    <form
      className="space-y-4 overflow-y-auto p-4 sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        // (los eventos de un portal suben al formulario o panel que lo abrió)
        e.stopPropagation();
        onSubmit({
          name: v.name.trim(), quantity: Number(v.quantity), weight: Number(v.weight), notes: v.notes.trim(),
          ...(v.section === "equipment" ? { equipment: true } : {}),
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <label className={smallLabel}>Nombre<input autoFocus required maxLength={MAX_ITEM_NAME} value={v.name} onChange={set("name")} className={input} /></label>
        <label className={smallLabel}>Sección
          <select value={v.section} onChange={set("section")} className={input}>
            <option value="other">Otras posesiones</option>
            <option value="equipment">Equipamiento (se puede equipar)</option>
          </select>
        </label>
        <label className={smallLabel}>Cantidad<input type="number" required min={1} max={MAX_QUANTITY} value={v.quantity} onChange={set("quantity")} className={input} /></label>
        <label className={smallLabel}>Peso por unidad (lb)
          <input type="number" required min={0} max={MAX_ITEM_WEIGHT} step="0.01" value={v.weight} onChange={set("weight")} className={input} />
          <span className="mt-1 block text-right font-normal">= {fmt(total)} lb</span>
        </label>
      </div>
      <label className={smallLabel}>Descripción<textarea rows={3} maxLength={MAX_ITEM_NOTES} value={v.notes} onChange={set("notes")} className={input} /></label>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onCancel} className={ghostButton}>Cancelar</button>
        <button type="submit" disabled={busy} className={primaryButton}>
          {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Añadir
        </button>
      </div>
    </form>
  );
}
