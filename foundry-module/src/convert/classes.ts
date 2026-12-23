// Clases y subclases → objetos de dnd5e, con sus avances rellenos como si el personaje hubiera subido de nivel allí.
import type { ClassData, ClassTable } from "@/lib/rules/types";
import type { ExportClass, ExportEntry } from "@/lib/shared/foundryExport";
import { advancements } from "../match/match";
import type { CompendiumDoc, ItemSource, Rec } from "../types";
import { baseItem, ownIdentifier } from "./base";
import { asList, isRec, slug, type Ctx } from "./context";

/** Rasgo que se va a crear y que concede la clase. `uuid`: su documento en el compendio. */
export type GrantedChild = { id: string; uuid: string | null; level: number };
export type ClassResult = { value: ItemSource; origins: Map<string, string> };

const identifierOf = (entry: ExportEntry, match: CompendiumDoc | undefined, books: Ctx["books"]) =>
  String(match?.source.system.identifier ?? ownIdentifier(entry, books));

type Column = NonNullable<ClassTable["columns"]>[number];
// Una columna de números o de dados sirve como escala de dnd5e: solo los niveles en que cambia
function scaleOf(column: Column): { type: "number" | "dice"; scale: Rec } | null {
  const cells = column.values.map((raw) => {
    const v = String(raw ?? "");
    const dice = /^(\d*)d(\d+)$/.exec(v.trim());
    if (dice) return { number: Number(dice[1] || 1), faces: Number(dice[2]) };
    return /^\+?\d+$/.test(v.trim()) ? { value: Number(v) } : null;
  });
  const first = cells.find((c) => c !== null);
  if (!first) return null;
  const dice = "faces" in first;
  const scale: Rec = {};
  let last = "";
  for (const [i, c] of cells.entries()) {
    if (!c || "faces" in c !== dice) continue;
    const text = JSON.stringify(c);
    if (text !== last) scale[i + 1] = c;
    last = text;
  }
  return { type: dice ? "dice" : "number", scale };
}

const columnsOf = (entry: ExportEntry): (Column & { id: string })[] => {
  const table = isRec(entry.data) && isRec(entry.data.table) ? (entry.data.table as unknown as ClassTable) : null;
  return (table?.columns ?? []).filter((c): c is Column & { id: string } => !!c.id && Array.isArray(c.values) && !!scaleOf(c));
};

type Scale = { label: string; identifier: string; type: string; scale: Rec; distance?: Rec };
const SCALE_TYPES = new Set(["number", "dice", "distance", "string"]);

// Escalas que traen los datos de FoundryVTT del libro («Dados de energía psiónica»)
function bookScales(entry: ExportEntry): Scale[] {
  const list = isRec(entry.foundry) ? asList(entry.foundry.advancement) : [];
  return list.flatMap((a) => {
    if (!isRec(a) || a.type !== "ScaleValue" || !isRec(a.configuration) || !isRec(a.configuration.scale)) return [];
    const { identifier, type, scale } = a.configuration;
    if (!SCALE_TYPES.has(String(type))) return [];
    const steps = Object.entries(scale).flatMap(([level, v]) => {
      if (!/^\d{1,2}$/.test(level) || !isRec(v)) return [];
      return [[level, Object.fromEntries(Object.entries(v).filter(([k, x]) => ["value", "number", "faces"].includes(k) && typeof x === "number"))]];
    });
    const label = String(a.title ?? "").slice(0, 80);
    return [{ label, identifier: slug(String(identifier ?? label)), type: String(type), scale: Object.fromEntries(steps), ...(type === "distance" ? { distance: { units: "ft" } } : {}) }];
  });
}

/** Las del libro y, si no están ya, las columnas de la tabla de la clase. */
function ownScales(entry: ExportEntry): Scale[] {
  const book = bookScales(entry);
  const known = new Set(book.map((s) => s.identifier));
  const columns = columnsOf(entry).map((c) => ({ label: c.label, identifier: c.id, ...scaleOf(c)! }));
  return [...book, ...columns.filter((c) => !known.has(c.identifier))];
}

/** Escalas «clase.escala» que tendrá la clase o subclase: las del compendio o las suyas. */
export function classScales(entry: ExportEntry, match: CompendiumDoc | undefined, books: Ctx["books"]): Set<string> {
  const prefix = identifierOf(entry, match, books);
  const ids = match
    ? advancements(match).filter((a) => a.type === "ScaleValue").map((a) => (a.configuration as Rec | undefined)?.identifier || slug(String(a.title ?? a.name ?? "")))
    : ownScales(entry).map((s) => s.identifier);
  return new Set(ids.filter(Boolean).map((id) => `${prefix}.${String(id)}`));
}

// Rellena los avances que conceden rasgos con los que se van a crear, y apunta de qué avance sale cada uno
function linkGrants(item: ItemSource, children: GrantedChild[]): Map<string, string> {
  const origins = new Map<string, string>();
  for (const [key, a] of Object.entries((item.system.advancement ?? {}) as Record<string, Rec>)) {
    if (a.type !== "ItemGrant") continue;
    const uuids = ((a.configuration as { items?: { uuid: string }[] } | undefined)?.items ?? []).map((i) => i.uuid);
    const granted = children.filter((c) => c.uuid && c.level === Number(a.level ?? 0) && uuids.includes(c.uuid));
    if (!granted.length) continue;
    a.value = { ...(isRec(a.value) ? a.value : {}), added: Object.fromEntries(granted.map((c) => [c.id, c.uuid])) };
    for (const c of granted) origins.set(c.id, `${item._id}.${String(a._id ?? key)}`);
  }
  return origins;
}

// Avances de una clase o subclase que no está en los compendios
function ownAdvancement(entry: ExportEntry, ctx: Ctx, first: Rec[] = []): Record<string, Rec> {
  const advancement: Record<string, Rec> = {};
  const add = (a: Rec) => {
    const id = ctx.makeId();
    advancement[id] = { _id: id, ...a };
  };
  first.forEach(add);
  for (const { label, ...configuration } of ownScales(entry)) add({ type: "ScaleValue", title: label, configuration, value: {} });
  return advancement;
}

function ownClass(item: ItemSource, entry: ExportEntry, ctx: Ctx): void {
  const data = (isRec(entry.data) ? entry.data : {}) as Partial<ClassData>;
  Object.assign(item.system, {
    advancement: ownAdvancement(entry, ctx, [{ type: "HitPoints", configuration: {}, value: {} }]),
    hd: { denomination: `d${data.hitDie ?? 8}`, spent: 0 },
    spellcasting: { progression: data.spellcasting?.progression ?? "none", ability: data.spellcasting?.ability ?? "" },
  });
}

export function classItem(
  cls: ExportClass, entry: ExportEntry, match: CompendiumDoc | undefined, children: GrantedChild[], hitDiceSpent: number, ctx: Ctx,
): ClassResult {
  const item = baseItem(cls.instanceId, entry, match, "class", ctx);
  if (!match) ownClass(item, entry, ctx);
  const { system } = item;
  system.levels = cls.level;
  system.hd = { ...(isRec(system.hd) ? system.hd : {}), spent: hitDiceSpent };
  const all = Object.values((system.advancement ?? {}) as Record<string, Rec>);
  const hitPoints = all.find((a) => a.type === "HitPoints");
  if (hitPoints) hitPoints.value = Object.fromEntries(cls.hp.map((hp, i) => [i + 1, hp]));
  return { value: item, origins: linkGrants(item, children) };
}

export function subclassItem(
  entry: ExportEntry, match: CompendiumDoc | undefined, classIdentifier: string, children: GrantedChild[], ctx: Ctx,
): ClassResult {
  const item = baseItem(entry.instanceId, entry, match, "subclass", ctx);
  item.system.classIdentifier = classIdentifier;
  if (!match) item.system.advancement = ownAdvancement(entry, ctx);
  if (!match && isRec(entry.data) && isRec(entry.data.spellcasting)) {
    const { progression, ability } = entry.data.spellcasting;
    item.system.spellcasting = { progression, ability };
  }
  return { value: item, origins: linkGrants(item, children) };
}

/** Apunta en la clase qué subclase tiene. */
export function linkSubclass(cls: ItemSource, subclassId: string, uuid: string | null): void {
  const a = Object.values((cls.system.advancement ?? {}) as Record<string, Rec>).find((x) => x.type === "Subclass");
  if (a) a.value = { document: subclassId, uuid };
}

export { identifierOf };
