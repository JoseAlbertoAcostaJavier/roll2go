// Ediciones rápidas de la ficha (PG e inventario). Funciones puras: validan la entrada del cliente y devuelven la hoja
// nueva; las rutas las aplican tras comprobar el acceso. Sin Next ni mongoose.
import { cleanText } from "@/lib/utils/utils";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { ItemData, Ref } from "@/lib/rules/types";
import { canImprove, improvedName, isItemBonus } from "./itemBonus";
import { canEquip, itemUses, stackTarget } from "./itemUse";
import { MAX_ITEM_NAME, MAX_ITEM_WEIGHT, MAX_QUANTITY, MAX_TEMP_HP } from "./limits";
import type { Coins, Dnd2024SheetV2, Inventory, InventoryItem, ItemBonus } from "./sheet";

export type EditResult = { ok: true; sheet: Dnd2024SheetV2 } | { ok: false; error: string };

export { MAX_ITEM_NAME, MAX_ITEM_WEIGHT, MAX_QUANTITY, MAX_TEMP_HP };
export const MAX_COINS = 9_999_999;
export const MAX_ITEM_NOTES = 500;
/** Objetos distintos que se añaden de una vez. */
export const MAX_ADD = 50;
export const MAX_OTHER = 5000;
export const MAX_ITEMS = 300;
const COIN_KEYS: (keyof Coins)[] = ["cp", "sp", "ep", "gp", "pp"];

/** Objeto que se añade: del catálogo (`ref`) o personalizado (`name`, con su peso por unidad y si va en «Equipamiento»). */
export type NewItem = { ref?: Ref; name?: string; quantity?: number; notes?: string; weight?: number; equipment?: boolean };

export type InventoryOp =
  | ({ op: "add" } & NewItem)
  | { op: "addMany"; items: NewItem[] }
  | { op: "update"; id: string; quantity?: number; notes?: string; equipped?: boolean; attuned?: boolean; used?: number;
    /** Mejora «+1» a «+3»; 0 la quita. */ bonus?: 0 | ItemBonus }
  | { op: "remove"; id: string }
  | { op: "move"; id: string; container: string | null }
  | { op: "coins"; coins: Coins }
  | { op: "other"; text: string };

/** Objetos con los que se puede estar sintonizado a la vez. */
export const MAX_ATTUNED = 3;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const isInt = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

/** PG actuales (0..máximo calculado) y temporales (0–9999). Lo que no llega se conserva. */
export function applyHp(sheet: Dnd2024SheetV2, input: unknown, maxHp: number): EditResult {
  if (!isObj(input)) return fail("Petición no válida.");
  const hp = { ...sheet.hp };
  if (input.current !== undefined) {
    if (!isInt(input.current) || input.current < 0 || input.current > maxHp)
      return fail(`Los PG actuales van de 0 a ${maxHp}.`);
    hp.current = input.current;
  }
  if (input.temp !== undefined) {
    if (!isInt(input.temp) || input.temp < 0 || input.temp > MAX_TEMP_HP)
      return fail(`Los PG temporales van de 0 a ${MAX_TEMP_HP}.`);
    hp.temp = input.temp;
  }
  return { ok: true, sheet: { ...sheet, hp } };
}

const itemData = (e: CatalogEntry | null) => e?.data as ItemData | undefined;
const isShield = (d: ItemData | undefined) => d?.armor?.category === "shield";
const isBodyArmor = (d: ItemData | undefined) => !!d?.armor && !isShield(d);

const QUANTITY_ERROR = `La cantidad va de 0 a ${MAX_QUANTITY}.`;
const NOTES_ERROR = `Las notas admiten ${MAX_ITEM_NOTES} caracteres como máximo.`;
const cleanNotes = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const notes = cleanText(v);
  return notes.length <= MAX_ITEM_NOTES ? notes : null;
};

export function applyInventoryOp(
  sheet: Dnd2024SheetV2,
  op: unknown,
  resolveItem: (ref: Ref) => CatalogEntry | null,
  makeId: () => string,
): EditResult {
  if (!isObj(op) || typeof op.op !== "string") return fail("Petición no válida.");
  const inv = sheet.inventory;
  const save = (inventory: Inventory): EditResult => ({ ok: true, sheet: { ...sheet, inventory } });
  const unavailable = () => fail("Ese objeto no está disponible para este personaje.");

  // Al equipar una armadura o un escudo se desequipa el anterior de su mismo tipo
  const unequipSameKind = (items: InventoryItem[], line: InventoryItem, data: ItemData | undefined) => {
    const kind = isShield(data) ? isShield : isBodyArmor(data) ? isBodyArmor : null;
    if (!kind) return items;
    return items.map((i) =>
      i.id !== line.id && i.equipped && i.ref && kind(itemData(resolveItem(i.ref))) ? { ...i, equipped: false } : i,
    );
  };

  const isContainer = (l: InventoryItem) => !!l.ref && !!itemData(resolveItem(l.ref))?.container;
  const withoutContainer = (l: InventoryItem): InventoryItem => {
    const rest = { ...l };
    delete rest.container;
    return rest;
  };

  switch (op.op) {
    // Varios a la vez: o se añaden todos o ninguno
    case "addMany": {
      if (!Array.isArray(op.items) || op.items.length === 0 || op.items.length > MAX_ADD)
        return fail(`Puedes añadir entre 1 y ${MAX_ADD} objetos a la vez.`);
      let next = sheet;
      for (const item of op.items) {
        if (!isObj(item)) return fail("Petición no válida.");
        const r = applyInventoryOp(next, { ...item, op: "add" }, resolveItem, makeId);
        if (!r.ok) return r;
        next = r.sheet;
      }
      return { ok: true, sheet: next };
    }
    case "add": {
      const quantity = op.quantity === undefined ? 1 : op.quantity;
      if (!isInt(quantity) || quantity < 0 || quantity > MAX_QUANTITY) return fail(QUANTITY_ERROR);
      const notes = op.notes === undefined ? "" : cleanNotes(op.notes);
      if (notes === null) return fail(NOTES_ERROR);
      let ref: Ref | null = null;
      let name: string;
      if (op.ref !== undefined && op.ref !== null) {
        if (!isObj(op.ref) || typeof op.ref.book !== "string" || typeof op.ref.key !== "string") return unavailable();
        const entry = resolveItem({ book: op.ref.book, key: op.ref.key });
        if (!entry) return unavailable();
        ref = { book: entry.ref.book, key: entry.ref.key };
        name = (entry.nameEs ?? entry.name).slice(0, MAX_ITEM_NAME);
      } else {
        name = typeof op.name === "string" ? cleanText(op.name).trim() : "";
        if (!name) return fail("Escribe un nombre.");
        if (name.length > MAX_ITEM_NAME) return fail(`El nombre admite ${MAX_ITEM_NAME} caracteres como máximo.`);
      }
      // Peso y sección propios, solo en los personalizados
      const own: Pick<InventoryItem, "weight" | "equipment"> = {};
      if (!ref && op.weight !== undefined) {
        if (typeof op.weight !== "number" || !Number.isFinite(op.weight) || op.weight < 0 || op.weight > MAX_ITEM_WEIGHT)
          return fail(`El peso va de 0 a ${MAX_ITEM_WEIGHT} lb.`);
        if (op.weight > 0) own.weight = Math.round(op.weight * 100) / 100;
      }
      if (!ref && op.equipment === true) own.equipment = true;
      // Si ya lo lleva, se suma a esa línea en vez de crear otra
      const same = stackTarget(inv.items, { ref, name, notes, ...own }, itemData(ref ? resolveItem(ref) : null));
      if (same) {
        if (same.quantity + quantity > MAX_QUANTITY) return fail(QUANTITY_ERROR);
        return save({ ...inv, items: inv.items.map((i) => (i.id === same.id ? { ...i, quantity: i.quantity + quantity } : i)) });
      }
      if (inv.items.length >= MAX_ITEMS) return fail(`El inventario admite ${MAX_ITEMS} líneas como máximo.`);
      const line: InventoryItem = { id: makeId(), ref, name, quantity, equipped: false, notes, ...own };
      return save({ ...inv, items: [...inv.items, line] });
    }
    case "update": {
      const line = typeof op.id === "string" ? inv.items.find((i) => i.id === op.id) : undefined;
      if (!line) return fail("Ese objeto no está en el inventario.");
      const next = { ...line };
      if (op.quantity !== undefined) {
        if (!isInt(op.quantity) || op.quantity < 0 || op.quantity > MAX_QUANTITY) return fail(QUANTITY_ERROR);
        next.quantity = op.quantity;
      }
      if (op.notes !== undefined) {
        const notes = cleanNotes(op.notes);
        if (notes === null) return fail(NOTES_ERROR);
        next.notes = notes;
      }
      if (op.bonus !== undefined) {
        const bonus = op.bonus === 0 ? undefined : op.bonus;
        if (bonus !== undefined && !isItemBonus(bonus)) return fail("La mejora va de +1 a +3.");
        if (bonus && !canImprove(itemData(line.ref ? resolveItem(line.ref) : null)))
          return fail("Solo se pueden mejorar armas, armaduras, escudos y munición que no sean mágicos.");
        next.name = improvedName(line.name, line.bonus, bonus);
        if (bonus) next.bonus = bonus;
        else delete next.bonus;
      }
      // Usos o cargas gastados entre todas las unidades; al agotar una unidad de usos, esa unidad se gasta
      if (op.used !== undefined) {
        const uses = itemUses(line.ref ? resolveItem(line.ref) : null);
        if (!uses) return fail("Ese objeto no tiene usos.");
        const max = uses.max * next.quantity;
        if (!isInt(op.used) || op.used < 0 || op.used > max) return fail(`Los usos van de 0 a ${max}.`);
        let used = op.used;
        while (uses.kind === "uses" && used >= uses.max && next.quantity > 1) {
          used -= uses.max;
          next.quantity--;
        }
        if (used > 0) next.used = used;
        else delete next.used;
      }
      let items = inv.items;
      if (op.attuned !== undefined) {
        if (typeof op.attuned !== "boolean") return fail("Petición no válida.");
        if (op.attuned && !line.attuned && inv.items.filter((i) => i.attuned).length >= MAX_ATTUNED)
          return fail(`Solo puedes sintonizar ${MAX_ATTUNED} objetos a la vez.`);
        next.attuned = op.attuned;
      }
      if (op.equipped !== undefined) {
        if (typeof op.equipped !== "boolean") return fail("Petición no válida.");
        if (op.equipped) {
          const data = itemData(line.ref ? resolveItem(line.ref) : null);
          if (line.ref ? !canEquip(data, line.ref.key) : !line.equipment)
            return fail("Solo se pueden equipar armas, armaduras, escudos, ropa, mochilas y objetos que se llevan puestos.");
          items = unequipSameKind(items, line, data);
        }
        next.equipped = op.equipped;
        // «Activo» solo aplica fuera de los contenedores: equipar saca la línea de su contenedor
        if (op.equipped) delete next.container;
      }
      return save({ ...inv, items: items.map((i) => (i.id === line.id ? next : i)) });
    }
    case "remove": {
      if (typeof op.id !== "string" || !inv.items.some((i) => i.id === op.id))
        return fail("Ese objeto no está en el inventario.");
      // El contenido de un contenedor eliminado queda suelto
      return save({
        ...inv,
        items: inv.items.filter((i) => i.id !== op.id).map((i) => (i.container === op.id ? withoutContainer(i) : i)),
      });
    }
    case "move": {
      const line = typeof op.id === "string" ? inv.items.find((i) => i.id === op.id) : undefined;
      if (!line) return fail("Ese objeto no está en el inventario.");
      if (op.container !== null && typeof op.container !== "string") return fail("Petición no válida.");
      if (op.container === null) {
        return save({ ...inv, items: inv.items.map((i) => (i.id === line.id ? withoutContainer(i) : i)) });
      }
      const target = inv.items.find((i) => i.id === op.container);
      if (!target) return fail("Ese objeto no está en el inventario.");
      if (!isContainer(target)) return fail("Ese objeto no es un contenedor.");
      if (isContainer(line) || target.id === line.id) return fail("Un contenedor no puede ir dentro de otro.");
      // Lo guardado deja de estar equipado
      return save({
        ...inv,
        items: inv.items.map((i) => (i.id === line.id ? { ...i, container: target.id, equipped: false } : i)),
      });
    }
    case "coins": {
      if (!isObj(op.coins)) return fail("Petición no válida.");
      const coins = {} as Coins;
      for (const k of COIN_KEYS) {
        const v = op.coins[k];
        if (!isInt(v) || v < 0 || v > MAX_COINS) return fail(`Las monedas van de 0 a ${MAX_COINS.toLocaleString("es-ES")}.`);
        coins[k] = v;
      }
      return save({ ...inv, coins });
    }
    case "other": {
      if (typeof op.text !== "string") return fail("Petición no válida.");
      const other = cleanText(op.text);
      if (other.length > MAX_OTHER) return fail(`Las otras posesiones admiten ${MAX_OTHER} caracteres como máximo.`);
      return save({ ...inv, other });
    }
    default:
      return fail("Operación no válida.");
  }
}
