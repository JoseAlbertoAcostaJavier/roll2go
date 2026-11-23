// Búsqueda, chips de filtro y secciones de la pestaña Inventario. Módulo puro.
import { effectiveContainer, inventoryWeights, type WeightInfo } from "./inventory";
import { itemTypeName, rarityName, weaponPropertyName } from "./labels";
import type { InventoryItem } from "./sheet";

/** Capacidad de un contenedor: `text` es la que no va en peso («12 pies cúbicos», «20 × Virote»). */
export type ContainerInfo = { weight: number | null; text: string | null; weightless: boolean };

/** Datos del catálogo de cada línea (clave: id de la línea). Pesos en libras, `value` en pc; `type` y `properties` son códigos de 5etools. */
export type ItemInfo = WeightInfo & {
  equippable: boolean;
  nameEn: string | null;
  type: string | null;
  rarity: string | null;
  /** Requiere sintonización. */
  attunement?: boolean;
  properties: string[];
  value: number;
  container: ContainerInfo | null;
};

/** Minúsculas y sin tildes. */
export const searchText = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Si la línea casa con la búsqueda `q` (nombre, nombre en inglés, tipo, rareza y propiedades). `q` vacío casa con todo. */
export function matchesItem(line: InventoryItem, info: ItemInfo | undefined, q: string): boolean {
  const needle = searchText(q).trim();
  if (!needle) return true;
  const parts = [line.name];
  if (info) {
    if (info.nameEn) parts.push(info.nameEn);
    if (info.type) parts.push(itemTypeName(info.type));
    if (info.rarity) parts.push(rarityName(info.rarity));
    parts.push(...info.properties.map(weaponPropertyName));
  }
  return searchText(parts.join(" ")).includes(needle);
}

type Info = Record<string, ItemInfo | undefined>;

/** Líneas de la sección Sintonización: las que la requieren y las ya sintonizadas, para poder deshacerlo. */
export const attunementLines = (items: InventoryItem[], info: Info): InventoryItem[] =>
  items.filter((l) => info[l.id]?.attunement || l.attuned);

/** Chips de filtro, en orden: Todo, Equipado, un chip por línea contenedora y Otras posesiones. */
export function inventoryChips(items: InventoryItem[], info: Info): { id: string; label: string }[] {
  return [
    { id: "todo", label: "Todo" },
    { id: "equipado", label: "Equipado" },
    ...items.filter((i) => info[i.id]?.container).map((i) => ({ id: i.id, label: i.name })),
    { id: "otras", label: "Otras posesiones" },
  ];
}

export type InventoryGroup = {
  id: string;
  title: string;
  lines: InventoryItem[];
  container: { line: InventoryItem; weight: number; capacity: ContainerInfo; over: boolean } | null;
};

/**
 * Grupos de la sección activa: «Equipo» (lo suelto) y uno por contenedor. Con `q`, solo las líneas que casan y sin
 * grupos vacíos.
 */
export function inventoryGroups(items: InventoryItem[], info: Info, section: string, q: string): InventoryGroup[] {
  const { byContainer } = inventoryWeights(items, info);
  const loose = (i: InventoryItem) => effectiveContainer(i, items, info) === null;
  const equipo = (lines: InventoryItem[]): InventoryGroup => ({ id: "equipo", title: "Equipo", lines, container: null });
  const containers = (): InventoryGroup[] =>
    items.flatMap((line) => {
      const capacity = info[line.id]?.container;
      if (!capacity) return [];
      const weight = byContainer[line.id] ?? 0;
      return [{
        id: line.id,
        title: line.name,
        lines: items.filter((i) => effectiveContainer(i, items, info) === line.id),
        container: { line, weight, capacity, over: capacity.weight !== null && weight > capacity.weight },
      }];
    });

  let groups: InventoryGroup[];
  if (section === "otras") return [];
  if (section === "equipado") groups = [equipo(items.filter((i) => i.equipped))];
  else if (section === "todo") groups = [equipo(items.filter(loose)), ...containers()];
  else groups = containers().filter((g) => g.id === section);

  if (!searchText(q).trim()) return groups;
  return groups
    .map((g) => ({ ...g, lines: g.lines.filter((l) => matchesItem(l, info[l.id], q)) }))
    .filter((g) => g.lines.length > 0);
}

/** Carga para la barra del inventario: proporción ocupada (0-1, tope 1) y su nivel (holgada, cerca del límite o pasada). */
export function loadLevel(carried: number, capacity: number): { ratio: number; tone: "ok" | "near" | "over" } {
  const ratio = capacity > 0 ? carried / capacity : carried > 0 ? Infinity : 0;
  return { ratio: Math.min(1, Math.max(0, ratio)), tone: ratio > 1 ? "over" : ratio >= 0.8 ? "near" : "ok" };
}

/** Si el código de tipo de 5etools es de armadura o escudo (`LA`, `MA`, `HA`, `S`, con o sin `|libro`): se equipa con un escudo y no con una espada. */
export const isArmorType = (type: string | null | undefined) => !!type && /^(LA|MA|HA|S)(\||$)/.test(type);
