"use client";

import { Minus, Plus, TriangleAlert } from "lucide-react";
import type { Coins, InventoryItem } from "@/lib/rules/dnd2024/sheet/sheet";
import { effectiveContainer, inventoryWeights } from "@/lib/rules/dnd2024/sheet/inventory";
import { type ContainerInfo, type ItemInfo } from "@/lib/rules/dnd2024/sheet/inventoryTable";
import { itemTypeName, rarityName, weaponPropertyName } from "@/lib/rules/dnd2024/sheet/labels";
import type { SheetCustom } from "@/lib/rules/dnd2024/sheet/custom";
import OrderedSection from "./OrderedSection";
import { switchThumb, switchTrack, tagChip } from "./statUi";
import { useQuantitySteps } from "./useQuantitySteps";

const LB_TO_KG = 0.4536;
export const fmt = (n: number) => n.toLocaleString("es-ES", { maximumFractionDigits: 2 });
export const weightText = (lb: number) => `${fmt(lb)} lb (${fmt(lb * LB_TO_KG)} kg)`;

export const COINS: { key: keyof Coins; label: string }[] = [
  { key: "cp", label: "Cobre" }, { key: "sp", label: "Plata" }, { key: "ep", label: "Electro" }, { key: "gp", label: "Oro" }, { key: "pp", label: "Platino" },
];
export const goldValue = (c: Coins) => c.pp * 10 + c.gp + c.ep / 2 + c.sp / 10 + c.cp / 100;
/** Color de la barra de carga según `loadLevel`. */
export const LOAD_BAR = { ok: "bg-success", near: "bg-warning", over: "bg-brand" } as const;

export type InventoryActions = {
  quantity: (id: string, quantity: number) => void;
  equip: (id: string, equipped: boolean) => void;
  move: (id: string, container: string | null) => void;
  remove: (id: string) => void;
};

const goldText = (copper: number) => `${fmt(copper / 100)} po`;
// Columnas de las filas y de la barra de su grupo: objeto | peso | cantidad
const columns = "w-16 shrink-0 text-center";
const qtyColumn = "w-24 shrink-0 text-center";
const qtyButton = "flex h-7 w-7 items-center justify-center bg-panel-raised text-fg transition-colors enabled:hover:bg-line disabled:opacity-40";

// Una sección del inventario («Equipamiento», «Otras posesiones»). Lo que el filtro oculta sigue en el DOM
// (`hidden print:…`) para imprimir.
export default function InventoryTable({ id, title, lines, matches, visible, info, items, readOnly, actions, onOpen, custom, characterId, onAdd, empty }: {
  id: string;
  title: string;
  lines: InventoryItem[];
  /** Si la línea pasa la búsqueda. */
  matches: (l: InventoryItem) => boolean;
  visible: boolean;
  info: Record<string, ItemInfo | undefined>;
  items: InventoryItem[];
  readOnly: boolean;
  actions: Pick<InventoryActions, "equip" | "quantity">;
  /** Abre la ficha del objeto; `from` es el botón del nombre (recibe el foco al cerrarla). */
  onOpen: (id: string, from: HTMLElement) => void;
  custom: SheetCustom;
  characterId: string;
  /** El «+» de la sección: abre «Añadir objetos». */
  onAdd?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  empty: string;
}) {
  const total = lines.reduce((sum, l) => sum + (info[l.id]?.weight ?? l.weight ?? 0) * l.quantity, 0);
  const { byContainer } = inventoryWeights(items, info);
  return (
    <OrderedSection
      id={`inventario:${id}`}
      title={title}
      className={visible ? "" : "hidden print:block"}
      extra={`${fmt(total)} lb`}
      columns={(
        <>
          <span className={`${columns} hidden sm:block`}>Peso</span>
          <span className={`${qtyColumn} hidden sm:block`}>Cant.</span>
        </>
      )}
      rows={lines.map((l) => {
        const where = effectiveContainer(l, items, info);
        return {
          key: l.id,
          label: l.name,
          className: matches(l) ? "" : "hidden print:flex",
          node: (
            <Row
              line={l} data={info[l.id]} where={items.find((x) => x.id === where)?.name ?? null} load={byContainer[l.id] ?? 0}
              readOnly={readOnly} actions={actions} onOpen={onOpen}
            />
          ),
        };
      })}
      custom={custom}
      characterId={characterId}
      isOwner={!readOnly}
      canHide={false}
      onAdd={onAdd}
      empty={empty}
    />
  );
}

// Lo que lleva dentro un contenedor: «12/30 lb dentro», «3 lb dentro (20 × Virote)»
function ContainerLoad({ data, load }: { data: ContainerInfo; load: number }) {
  const over = data.weight !== null && load > data.weight;
  return (
    <span className={`mt-1 block text-xs ${over ? "font-semibold text-brand-soft" : "text-muted"}`}>
      {over && <TriangleAlert size={12} aria-hidden="true" className="mr-1 inline" />}
      {data.weight !== null ? `${fmt(load)}/${fmt(data.weight)} lb dentro` : `${fmt(load)} lb dentro${data.text ? ` (${data.text})` : ""}`}
      {over && " · Sobrecargado"}
      {data.weightless && " · El contenido no pesa"}
    </span>
  );
}

function Row({ line: l, data, where, load, readOnly, actions, onOpen }: {
  line: InventoryItem;
  data: ItemInfo | undefined;
  /** Nombre del contenedor donde está la línea; `null` = suelta. */
  where: string | null;
  /** Peso de lo que lleva dentro, si es un contenedor. */
  load: number;
  readOnly: boolean;
  actions: Pick<InventoryActions, "equip" | "quantity">;
  onOpen: (id: string, from: HTMLElement) => void;
}) {
  const steps = useQuantitySteps();
  const tags = [
    ...(data?.properties.map(weaponPropertyName) ?? []),
    ...(data?.rarity ? [rarityName(data.rarity)] : []),
    ...(data && data.value > 0 ? [goldText(data.value)] : []),
  ];
  const canEquip = data ? data.equippable : !!l.equipment;
  const weight = (data?.weight ?? l.weight ?? 0) * l.quantity;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3">
      {canEquip && (readOnly ? (
        <span className={`shrink-0 text-xs font-semibold ${l.equipped ? "text-success" : "text-muted"}`}>{l.equipped ? "Equipado" : "—"}</span>
      ) : (
        // Interruptor de equipar, como el de preparar conjuros y como en Roll20
        <label
          title={l.equipped ? "Equipado: pulsa para quitártelo" : "Equipar"}
          className={`${switchTrack} after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] print:hidden`}
        >
          <input
            type="checkbox"
            className="peer sr-only"
            checked={l.equipped}
            aria-label={`Equipar ${l.name}`}
            onChange={() => actions.equip(l.id, !l.equipped)}
          />
          <span aria-hidden="true" className={switchThumb} />
        </label>
      ))}
      <div className="min-w-40 flex-1">
        <button
          type="button"
          onClick={(e) => onOpen(l.id, e.currentTarget)}
          className="inline-block rounded-sm text-left font-semibold text-fg underline-offset-2 hover:text-brand-soft hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-soft"
        >
          {l.name}
        </button>
        <span className="block text-xs text-muted">
          {[data?.type ? itemTypeName(data.type) : l.ref ? "" : "Personalizado", where ? `En ${where}` : ""].filter(Boolean).join(" · ")}
        </span>
        {data?.container && <ContainerLoad data={data.container} load={load} />}
        {tags.length > 0 && (
          <span className="mt-1 flex flex-wrap gap-1">
            {tags.map((t) => <span key={t} className={tagChip}>{t}</span>)}
          </span>
        )}
        {l.notes && <span className="mt-1 block text-xs text-muted">{l.notes}</span>}
      </div>
      <span title={weight > 0 ? weightText(weight) : undefined} className={`${columns} text-sm font-semibold text-muted`}>
        {weight > 0 ? `${fmt(weight)} lb` : "—"}
      </span>
      <div className={qtyColumn}>
        {readOnly || !steps ? <span className="font-semibold">{l.quantity}</span> : (
          <>
            <span className="inline-flex items-center overflow-hidden rounded-md border border-line print:hidden">
              <button type="button" className={qtyButton} disabled={l.quantity <= 1} aria-label={`Quitar una unidad de ${l.name}`} onClick={() => actions.quantity(l.id, l.quantity - 1)}>
                <Minus size={14} aria-hidden="true" />
              </button>
              <span className="w-9 text-center text-sm font-semibold text-fg" aria-label={`Cantidad de ${l.name}`}>{l.quantity}</span>
              <button type="button" className={qtyButton} aria-label={`Añadir una unidad de ${l.name}`} onClick={() => actions.quantity(l.id, l.quantity + 1)}>
                <Plus size={14} aria-hidden="true" />
              </button>
            </span>
            <span className="hidden font-semibold print:inline">{l.quantity}</span>
          </>
        )}
      </div>
    </div>
  );
}
