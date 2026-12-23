// Lo que quiere Roll2Go frente a lo que hay en la ficha: qué se crea, se actualiza, se quita o se conserva. Pura.
// Las reglas son las del §7.1 del diseño; solo tocan las secciones marcadas y nunca lo que no puso el módulo.
import { cleanFlags, liveSource, type AutomationMark } from "./automate/plan";
import { isRec, MODULE_ID } from "./convert/context";
import { isGenericIcon } from "./convert/icons";
import type { ActorSnapshot, ImportedItem } from "./snapshot";
import type { ItemSource, Rec, Section } from "./types";

export type ImportOptions = {
  spanish: boolean; compendiumIcons: boolean;
  /** Después de importar, automatizar con CAT lo de libros oficiales. */
  automate: boolean;
  /** Lo editado a mano en FoundryVTT no se pisa. */
  keepEdited: boolean;
  /** Los conjuros preparados son los de Roll2Go. */
  usePrepared: boolean;
  /** Lo del inventario que ya no está en Roll2Go se quita. */
  removeMissing: boolean;
  /** Lo del inventario borrado en FoundryVTT vuelve. */
  restoreDeleted: boolean;
};
export type ChangeKind = "create" | "update" | "remove" | "keepEdited" | "keepMissing" | "skipDeleted";
export type Change = { kind: ChangeKind; section: Section; name: string };
/** `play`: cambios de partida que manda Roll2Go (preparado, gastado) y lo que falte en la marca: se escriben sin sustituir el objeto. */
export type Diff = { create: ItemSource[]; update: ItemSource[]; play: Rec[]; remove: string[]; changes: Change[] };

const STRUCTURE = new Set(["class", "subclass"]);
const INVENTORY_SECTIONS = new Set<Section>(["gear", "weapons"]);
const markOf = (i: ItemSource): Rec => (i.flags?.[MODULE_ID] ?? {}) as Rec;
/** Lo gastado lo dice Roll2Go: se importan los usos y es un contador que lleva él. */
const usesFromSheet = (i: ItemSource, sections: ReadonlySet<Section>) => sections.has("uses") && markOf(i).foundryUses !== true;

/**
 * Pone en lo que se va a enviar lo que manda FoundryVTT: cantidad, equipo y contenedor del inventario, lo gastado si no se
 * importan los usos, el preparado si así se elige y los dados de golpe gastados si no se importan. Cambia `item`.
 */
export function keepPlay(item: ItemSource, had: ImportedItem, sections: ReadonlySet<Section>, options: ImportOptions): void {
  const s = item.system;
  const { state } = had;
  if (INVENTORY_SECTIONS.has(had.section)) {
    Object.assign(s, { quantity: state.quantity, equipped: state.equipped, attuned: state.attuned, container: state.container });
  }
  if (!usesFromSheet(item, sections) && isRec(s.uses) && state.spent !== null) {
    const max = Number(s.uses.max);
    s.uses = { ...s.uses, spent: Number.isFinite(max) && s.uses.max !== "" ? Math.min(state.spent, max) : state.spent };
  }
  if (!options.usePrepared && item.type === "spell" && state.prepared !== null) s.prepared = state.prepared;
  if (!sections.has("hitDice") && item.type === "class" && isRec(s.hd) && state.hdSpent !== null) s.hd = { ...s.hd, spent: state.hdSpent };
}

/** Lo de la partida que manda Roll2Go en esta importación y es distinto en FoundryVTT. */
function playChanges(item: ItemSource, had: ImportedItem, sections: ReadonlySet<Section>, options: ImportOptions): Rec {
  const s = item.system;
  const { state } = had;
  const out: Rec = {};
  if (options.usePrepared && item.type === "spell" && state.prepared !== null && s.prepared !== state.prepared) out["system.prepared"] = s.prepared;
  if (usesFromSheet(item, sections) && isRec(s.uses) && state.spent !== null && s.uses.spent !== state.spent) out["system.uses.spent"] = s.uses.spent;
  if (sections.has("hitDice") && item.type === "class" && isRec(s.hd) && state.hdSpent !== null && s.hd.spent !== state.hdSpent) {
    out["system.hd.spent"] = s.hd.spent;
  }
  return out;
}

/** Datos de la marca que no apuntaban las versiones anteriores del módulo: se completan sin sustituir el objeto. */
function missingMark(item: ItemSource, had: ImportedItem): Rec {
  const mark = markOf(item);
  const old = (had.flags[MODULE_ID] ?? {}) as Rec;
  return Object.fromEntries(["source5e", "owners"].filter((k) => k in mark && !(k in old)).map((k) => [`flags.${MODULE_ID}.${k}`, mark[k]]));
}

// Al sustituir un objeto se conservan las marcas de otros módulos (menos las de su automatización) y de dnd5e, y el icono, si no es uno genérico: no son reglas
function keepForeign(item: ItemSource, had: ImportedItem): void {
  const own = item.flags ?? {};
  const mark = had.flags[MODULE_ID] as Rec;
  item.flags = { ...cleanFlags(had.flags, isRec(mark?.automation) ? (mark.automation as AutomationMark) : null), ...own, dnd5e: { ...(isRec(had.flags.dnd5e) ? had.flags.dnd5e : {}), ...(isRec(own.dnd5e) ? own.dnd5e : {}) } };
  // Alguien quitó la automatización en CAT: se recuerda, para no volver a ponerla
  if (isRec(mark?.automation) && !liveSource(had.flags)) item.flags[MODULE_ID] = { ...markOf(item), automation: mark.automation };
  if (!isGenericIcon(had.img)) item.img = had.img!;
}

export function diffItems(
  wanted: ItemSource[], snapshot: ActorSnapshot, sections: ReadonlySet<Section>, options: ImportOptions,
): Diff {
  const out: Diff = { create: [], update: [], play: [], remove: [], changes: [] };
  const change = (kind: ChangeKind, section: Section, name: string) => out.changes.push({ kind, section, name });
  const seen = new Set<string>();
  const deleted = new Set(snapshot.importedLines);

  for (const item of wanted) {
    const mark = markOf(item);
    const instanceId = String(mark.instanceId);
    const section = mark.section as Section;
    seen.add(instanceId);
    const had = snapshot.items.get(instanceId);
    if (!had) {
      if (INVENTORY_SECTIONS.has(section) && deleted.has(instanceId) && !options.restoreDeleted) {
        change("skipDeleted", section, item.name);
        continue;
      }
      out.create.push(item);
      change("create", section, item.name);
      continue;
    }
    // Se creó en FoundryVTT y se envió a Roll2Go: es del jugador y se queda siempre como está
    if (had.pushed) continue;
    const play = { ...missingMark(item, had), ...playChanges(item, had, sections, options) };
    const playOnly = () => Object.keys(play).length && out.play.push({ _id: had.id, ...play });
    keepPlay(item, had, sections, options);
    // Sin cambios en Roll2Go no se sustituye, aunque se haya editado en FoundryVTT; lo de la partida sí se escribe
    if (had.sent === mark.sent) {
      playOnly();
      continue;
    }
    if (had.edited && options.keepEdited && !STRUCTURE.has(item.type)) {
      playOnly();
      change("keepEdited", section, item.name);
      continue;
    }
    keepForeign(item, had);
    change("update", section, item.name);
    // Si cambia de tipo (un objeto propio que ahora está en el compendio) no se puede sustituir en su sitio
    if (had.type !== item.type) {
      out.remove.push(had.id);
      out.create.push(item);
    } else out.update.push(item);
  }

  for (const had of snapshot.items.values()) {
    if (seen.has(had.instanceId) || !sections.has(had.section)) continue;
    if (INVENTORY_SECTIONS.has(had.section) && (!options.removeMissing || had.pushed)) {
      change("keepMissing", had.section, had.name);
      continue;
    }
    out.remove.push(had.id);
    change("remove", had.section, had.name);
  }
  return out;
}
