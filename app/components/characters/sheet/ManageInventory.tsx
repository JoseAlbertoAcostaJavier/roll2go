"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, LoaderCircle, Minus, TriangleAlert, X } from "lucide-react";
import type { Coins, Inventory, InventoryItem } from "@/lib/rules/dnd2024/sheet/sheet";
import { MAX_COINS, type InventoryOp } from "@/lib/rules/dnd2024/sheet/edits";
import { effectiveContainer, inventoryWeights } from "@/lib/rules/dnd2024/sheet/inventory";
import { draftEquip, draftMove, draftRemove, draftUpdate, inventoryDiff } from "@/lib/rules/dnd2024/sheet/inventoryDraft";
import { inventoryGroups, loadLevel, splitInventory, type ItemInfo } from "@/lib/rules/dnd2024/sheet/inventoryTable";
import { field, primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import { BonusField, clampInt, NotesField, QuantityField } from "./InventoryFields";
import { COINS, fmt, goldValue, LOAD_BAR, weightText } from "./InventoryTable";
import { switchThumb, switchTrack } from "./statUi";
import { setQuantitySteps, useQuantitySteps } from "./useQuantitySteps";

const smallButton =
  "rounded-md border border-line px-2.5 py-1 text-xs font-semibold text-muted transition-colors hover:border-brand hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft";
const iconButton =
  "rounded-md p-1.5 text-muted transition-colors hover:bg-surface hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft";

const TABS = [{ id: "items", label: "Objetos" }, { id: "load", label: "Carga" }, { id: "coins", label: "Monedas" }] as const;

type Props = {
  inv: Inventory;
  info: Record<string, ItemInfo>;
  /** Capacidad de carga, en libras. */
  capacity: number;
  /** Envía los cambios; devuelve un mensaje de error o null. */
  onSave: (ops: InventoryOp[]) => Promise<string | null>;
  onClose: () => void;
  /** Botón que abrió la ventana (capturado al pulsar); recibe el foco al cerrar. */
  opener: HTMLElement | null;
};

/* Ventana «Gestionar inventario», como «Equipment» de Roll20: objetos en tarjetas (equipar, quitar y desplegar), carga y
   monedas. Nada se guarda hasta pulsar «Guardar»; «Cancelar» lo descarta. Foco atrapado y Escape cierra. */
export default function ManageInventory({ inv, info, capacity, onSave, onClose, opener }: Props) {
  const uid = useId();
  const box = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [draft, setDraft] = useState(inv);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("items");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const steps = useQuantitySteps();
  const ops = inventoryDiff(inv, draft);

  // Con la ventana abierta, la página de detrás no se desplaza
  useEffect(() => {
    closeButton.current?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    // Al imprimir la página debe poder salir entera
    const beforePrint = () => { document.body.style.overflow = overflow; };
    const afterPrint = () => { document.body.style.overflow = "hidden"; };
    window.addEventListener("beforeprint", beforePrint);
    window.addEventListener("afterprint", afterPrint);
    return () => {
      window.removeEventListener("beforeprint", beforePrint);
      window.removeEventListener("afterprint", afterPrint);
      document.body.style.overflow = overflow;
      if (opener?.isConnected) opener.focus();
    };
  }, [opener]);

  // Al quitar una fila desaparece con el foco: se queda en la ventana
  function remove(id: string) {
    setDraft((d) => draftRemove(d, id));
    requestAnimationFrame(() => {
      if (box.current && !box.current.contains(document.activeElement)) box.current.focus();
    });
  }

  async function save() {
    if (ops.length === 0) return onClose();
    setBusy(true);
    setError("");
    const message = await onSave(ops);
    setBusy(false);
    if (message) setError(message);
    else onClose();
  }

  function onKeyDown(e: React.KeyboardEvent) {
    // Lo que ya gastó el menú «Mover» (Escape, Tab) no es de la ventana
    if (e.defaultPrevented) return;
    if (e.key === "Escape") {
      e.preventDefault();
      if (!busy) onClose();
    } else if (e.key === "Tab" && box.current) {
      const items = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href]")];
      const [first, last] = [items[0], items[items.length - 1]];
      const at = document.activeElement;
      if (at === box.current || (e.shiftKey ? at === first : at === last)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      }
    }
  }

  const { equipment, other } = splitInventory(draft.items, info);
  const containers = draft.items.filter((l) => info[l.id]?.container).map((l) => ({ id: l.id, name: l.name }));
  const list = (title: string, lines: InventoryItem[], empty: string) => (
    <section aria-label={title}>
      <h4 className="mb-2 text-sm font-semibold text-muted">{title}</h4>
      {lines.length === 0 ? <p className="text-sm text-muted">{empty}</p> : (
        <ul className="space-y-2">
          {lines.map((l) => (
            <Row
              key={l.id} line={l} data={info[l.id]} where={effectiveContainer(l, draft.items, info)} containers={containers}
              onEquip={(on) => setDraft((d) => draftEquip(d, info, l.id, on))}
              onMove={(to) => setDraft((d) => draftMove(d, l.id, to))}
              onUpdate={(p) => setDraft((d) => draftUpdate(d, l.id, p))}
              onRemove={() => remove(l.id)}
            />
          ))}
        </ul>
      )}
    </section>
  );

  // En `document.body`: un antepasado con `transform` (la animación de entrada de la ficha) haría que `fixed` se
  // colocara respecto a él y no a la ventana
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-2 sm:p-4 print:hidden"
      // Pulsar fuera cierra solo si no se pierde nada
      onClick={(e) => e.target === e.currentTarget && ops.length === 0 && !busy && onClose()}
    >
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${uid}-title`}
        tabIndex={-1}
        onKeyDown={onKeyDown}
        className="flex h-[52rem] max-h-full w-full max-w-3xl animate-pop flex-col rounded-xl border border-line bg-panel shadow-overlay outline-none"
      >
        <div className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-6">
          <h3 id={`${uid}-title`} className="min-w-0 flex-1 font-heading text-xl font-bold">Gestionar inventario</h3>
          <button ref={closeButton} type="button" disabled={busy} onClick={onClose} aria-label="Cerrar" className={iconButton}>
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div className="flex gap-5 px-4 pt-3 sm:px-6" role="group" aria-label="Apartados">
          {TABS.map((t) => (
            <button
              key={t.id} type="button" aria-pressed={tab === t.id} onClick={() => setTab(t.id)}
              className={`border-b-2 pb-1.5 font-heading font-bold transition-colors ${tab === t.id ? "border-brand text-fg" : "border-line-strong text-muted hover:text-fg"}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-6">
          {tab === "items" && (
            <>
              <label className="flex cursor-pointer items-center gap-3 border-b border-line pb-4 text-sm">
                <span className={switchTrack}>
                  <input type="checkbox" className="peer sr-only" checked={steps} onChange={(e) => setQuantitySteps(e.target.checked)} />
                  <span aria-hidden="true" className={switchThumb} />
                </span>
                Cambiar cantidades con − y + en la ficha
              </label>
              {list("Equipamiento", equipment, "Sin armas, armaduras, ropa ni mochilas.")}
              <div className="border-t border-line pt-4">{list("Otras posesiones", other, "Sin otras posesiones.")}</div>
            </>
          )}
          {tab === "load" && <Load inv={draft} info={info} capacity={capacity} />}
          {tab === "coins" && <CoinFields coins={draft.coins} onChange={(coins) => setDraft((d) => ({ ...d, coins }))} />}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line px-4 py-3 sm:px-6">
          {error && <p role="alert" className="mr-auto text-sm text-danger">{error}</p>}
          <button type="button" disabled={busy} onClick={onClose} className={secondaryButton}>Cancelar</button>
          <button type="button" disabled={busy} onClick={() => void save()} className={primaryButton}>
            {busy && <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />} Guardar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function Row({ line: l, data, where, containers, onEquip, onMove, onUpdate, onRemove }: {
  line: InventoryItem;
  data: ItemInfo | undefined;
  where: string | null;
  containers: { id: string; name: string }[];
  onEquip: (on: boolean) => void;
  onMove: (to: string | null) => void;
  onUpdate: (p: Parameters<typeof draftUpdate>[2]) => void;
  onRemove: () => void;
}) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const equippable = data ? data.equippable : !!l.equipment;
  // «Mover»: no en los contenedores; el destino no incluye donde ya está
  const targets: { id: string | null; name: string }[] = data?.container ? [] : [
    ...(where !== null ? [{ id: null, name: "Fuera del contenedor" }] : []),
    ...containers.filter((x) => x.id !== where && x.id !== l.id),
  ];
  const inside = containers.find((x) => x.id === where)?.name;
  return (
    <li className="rounded-md border border-line bg-surface/40">
      <div className="flex min-h-14 items-center gap-3 px-3 py-2 sm:px-4">
        <span className="min-w-0 flex-1 wrap-break-word font-semibold">
          {l.name}
          {l.quantity !== 1 && <span className="ml-1.5 text-sm font-normal text-muted">×{l.quantity}</span>}
          {inside && <span className="block text-xs font-normal text-muted">En {inside}</span>}
        </span>
        {equippable && (
          <label className="relative flex cursor-pointer items-center gap-2 text-sm font-semibold after:absolute after:-inset-y-2 after:inset-x-0 after:content-['']">
            <span className="max-sm:sr-only">Equipado</span>
            <span className={switchTrack}>
              <input type="checkbox" className="peer sr-only" checked={l.equipped} aria-label={`Equipar ${l.name}`} onChange={(e) => onEquip(e.target.checked)} />
              <span aria-hidden="true" className={switchThumb} />
            </span>
          </label>
        )}
        <button
          type="button" aria-label={`Quitar ${l.name}`} title="Quitar" onClick={onRemove}
          className="relative grid size-6 shrink-0 place-items-center rounded-full border border-danger text-danger transition-colors after:absolute after:-inset-1.5 after:content-[''] hover:bg-danger/15"
        >
          <Minus size={14} aria-hidden="true" />
        </button>
        <button
          type="button" aria-expanded={open} aria-controls={`${uid}-more`} aria-label={`${open ? "Plegar" : "Desplegar"} ${l.name}`}
          onClick={() => setOpen((x) => !x)} className={iconButton}
        >
          <ChevronDown size={18} aria-hidden="true" className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      </div>
      {open && (
        <div id={`${uid}-more`} className="flex flex-wrap items-end gap-3 border-t border-line px-3 py-3 text-xs font-semibold text-muted sm:px-4">
          <div><span className="mb-1 block">Cantidad</span><QuantityField label={`Cantidad de ${l.name}`} value={l.quantity} onCommit={(quantity) => onUpdate({ quantity })} /></div>
          {(data?.improvable || l.bonus) && (
            <div><span className="mb-1 block">Mejora</span><BonusField label={`Mejora de ${l.name}`} value={l.bonus} onCommit={(bonus) => onUpdate({ bonus })} /></div>
          )}
          <div className="min-w-40 flex-1"><span className="mb-1 block">Notas</span><NotesField label={`Notas de ${l.name}`} value={l.notes} onCommit={(notes) => onUpdate({ notes })} /></div>
          {targets.length > 0 && <MoveMenu name={l.name} targets={targets} onMove={onMove} />}
        </div>
      )}
    </li>
  );
}

function Load({ inv, info, capacity }: { inv: Inventory; info: Record<string, ItemInfo>; capacity: number }) {
  const { carried } = inventoryWeights(inv.items, info);
  const load = loadLevel(carried, capacity);
  const groups = inventoryGroups(inv.items, info).filter((g) => g.container);
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="font-semibold">Peso total: {weightText(carried)} <span className="font-normal text-muted">de {weightText(capacity)}</span></p>
        <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface">
          <div className={`h-full rounded-full ${LOAD_BAR[load.tone]}`} style={{ width: `${load.ratio * 100}%` }} />
        </div>
        {load.tone === "over" && <p className="flex items-center gap-1.5 text-sm font-semibold text-brand-soft"><TriangleAlert size={14} aria-hidden="true" /> Supera la capacidad de carga</p>}
      </div>
      {groups.length > 0 && (
        <section aria-label="Contenedores">
          <h4 className="mb-2 text-sm font-semibold text-muted">Contenedores</h4>
          <ul className="space-y-2">
            {groups.map(({ id, title, lines, container }) => {
              const c = container!;
              return (
                <li key={id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line bg-surface/40 px-3 py-3 text-sm sm:px-4">
                  <span className="min-w-0 flex-1 font-semibold">
                    {title}
                    <span className="block text-xs font-normal text-muted">
                      {lines.length === 1 ? "1 objeto" : `${lines.length} objetos`}{c.capacity.weightless && " · El contenido no pesa"}
                    </span>
                  </span>
                  <span className={c.over ? "font-semibold text-brand-soft" : "text-muted"}>
                    {c.capacity.weight !== null ? `${fmt(c.weight)}/${fmt(c.capacity.weight)} lb` : `${fmt(c.weight)} lb${c.capacity.text ? ` (${c.capacity.text})` : ""}`}
                    {c.over && " · Sobrecargado"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function CoinFields({ coins, onChange }: { coins: Coins; onChange: (c: Coins) => void }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {COINS.map(({ key, label }) => (
          <label key={key} className="text-sm font-semibold text-muted">{label}
            <input
              type="number" inputMode="numeric" min={0} max={MAX_COINS} value={coins[key]} onFocus={(e) => e.target.select()}
              onChange={(e) => onChange({ ...coins, [key]: clampInt(e.target.value, MAX_COINS, 0) })} className={`${field} mt-1 text-center`}
            />
          </label>
        ))}
      </div>
      <p className="text-sm text-muted">En total: {fmt(goldValue(coins))} po</p>
    </div>
  );
}

// Botón «Mover» con menú de destinos. El menú es `fixed` (dentro del panel) y se cierra si algo se desplaza.
export function MoveMenu({ name, targets, onMove }: {
  name: string;
  targets: { id: string | null; name: string }[];
  onMove: (to: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top?: number; bottom?: number; right: number }>({ right: 0 });
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus({ preventScroll: true });
    const close = () => {
      if (menu.current?.contains(document.activeElement)) trigger.current?.focus({ preventScroll: true });
      setOpen(false);
    };
    const outside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !trigger.current?.contains(e.target as Node)) close();
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  function toggle() {
    const r = trigger.current?.getBoundingClientRect();
    if (r) {
      const right = window.innerWidth - r.right;
      const fits = r.bottom + 4 + targets.length * 36 + 8 <= window.innerHeight;
      setPos(fits ? { top: r.bottom + 4, right } : { bottom: window.innerHeight - r.top + 4, right });
    }
    setOpen((o) => !o);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
      return;
    }
    const items = [...(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])];
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (step) {
      e.preventDefault();
      items[(at + step + items.length) % items.length]?.focus();
    } else if (e.key === "Tab") {
      trigger.current?.focus();
      setOpen(false);
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`Mover ${name}`}
        onClick={toggle}
        className={`${smallButton} inline-flex items-center gap-1`}
      >
        Mover <ChevronDown size={12} aria-hidden="true" />
      </button>
      {/* Dentro del panel (que ya está en `document.body`, sin `transform` encima), para que quede en el diálogo modal */}
      {open && (
        <div
          ref={menu}
          id={id}
          role="menu"
          aria-label={`Mover ${name}`}
          onKeyDown={onKeyDown}
          style={pos}
          className="fixed z-60 min-w-44 animate-fade-in rounded-md border border-line bg-overlay p-1 shadow-overlay"
        >
          {targets.map((t) => (
            <button
              key={t.id ?? "equipo"}
              type="button"
              role="menuitem"
              onClick={() => {
                close();
                onMove(t.id);
              }}
              className="block w-full rounded-md px-3 py-1.5 text-left text-sm hover:bg-surface focus:bg-surface focus:outline-none"
            >
              {t.name}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
