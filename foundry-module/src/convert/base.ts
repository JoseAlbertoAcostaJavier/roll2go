// Lo común a todos los objetos que se crean: partir del documento del compendio o de cero, y los usos.
import type { ExportCatalog, ExportUse } from "@/lib/shared/foundryExport";
import type { CompendiumDoc, ItemSource, Rec } from "../types";
import { importFlags, isRec, slug, type Ctx } from "./context";
import { formulaProblem } from "./formula";
import { PLACEHOLDER } from "./icons";
import { bookMechanics } from "./mechanics";

export const displayName = (e: { name: string; nameEs: string | null }, ctx: Ctx): string => (ctx.useSpanish && e.nameEs) || e.name;

// Los que usan dnd5e («path-zealot», como las subclases de sus compendios) y CPR (el rasgo que guarda los dados de superioridad)
const CANONICAL: Record<string, string> = { "combat-superiority": "superiority-dice", "path-of-the-zealot": "path-zealot" };

/** El identificador que le da 5etools, del que dependen sus fórmulas; el que esperan dnd5e y CPR, o el de Roll2Go. */
export function ownIdentifier(source: Pick<ExportCatalog, "name" | "identifier" | "foundry" | "bookId">, books: Ctx["books"]): string {
  const book = isRec(source.foundry) && typeof source.foundry.identifier === "string" ? slug(source.foundry.identifier) : "";
  if (book) return book;
  const own = source.identifier || slug(source.name);
  return (!books.get(source.bookId)?.own && CANONICAL[own]) || own;
}

/** Libro y edición de sus reglas, como los guarda dnd5e. Los libros propios no tienen sigla: va su nombre. */
export function sourceOf(source: { bookId: string }, ctx: Ctx): Rec {
  const book = ctx.books.get(source.bookId);
  if (!book) return { rules: "2024" };
  return { ...(book.own ? { custom: book.name } : { book: book.key }), rules: book.rules };
}

/**
 * Objeto de partida. Con `match`, una copia del documento del compendio, con sus mecánicas; si no, uno nuevo de tipo `type`. El
 * nombre y el texto son los de Roll2Go; el identificador sigue en inglés porque de él dependen las fórmulas.
 */
export function baseItem(
  instanceId: string, source: ExportCatalog, match: CompendiumDoc | undefined, type: string, ctx: Ctx,
): ItemSource {
  const copy = match ? structuredClone(match.source) : null;
  const system: Rec = copy?.system ?? { source: sourceOf(source, ctx) };
  if (source.text) system.description = { ...(isRec(system.description) ? system.description : {}), value: source.text };
  if (!system.identifier) system.identifier = ownIdentifier(source, ctx.books);
  const item: ItemSource = {
    _id: ctx.itemIds.get(instanceId) ?? ctx.makeId(), name: displayName(source, ctx), type: copy?.type ?? type,
    img: (ctx.compendiumIcons && copy?.img) || PLACEHOLDER, system, effects: copy?.effects ?? [],
    flags: { ...(copy?.flags ?? {}), ...importFlags(instanceId, source, ctx) },
    ...(match ? { _stats: { compendiumSource: match.uuid } } : {}),
  };
  if (match) bookMechanics(item, source.foundry, ctx);
  return item;
}

export const LONG = { period: "lr", type: "recoverAll" };
const shortRecovery = (short: ExportUse["short"]): Rec[] =>
  (short === "all" ? [{ period: "sr", type: "recoverAll" }] : typeof short === "number" ? [{ period: "sr", type: "formula", formula: String(short) }] : []);

/** Usos de un rasgo. `maxFormula`: la del libro, que sube de nivel con la ficha; si no vale, el número de Roll2Go. */
export function usesData(use: Pick<ExportUse, "max" | "used" | "short">, maxFormula: unknown, ctx: Ctx): Rec {
  const formula = typeof maxFormula === "string" && !formulaProblem(maxFormula, ctx.scales) ? maxFormula : String(use.max);
  return { max: formula, spent: use.used, recovery: [LONG, ...shortRecovery(use.short)] };
}

/** Pone lo gastado en un objeto del compendio que ya trae sus usos; si no los trae, los crea. */
export function applyUses(system: Rec, use: Pick<ExportUse, "max" | "used" | "short">, maxFormula: unknown, ctx: Ctx): void {
  const own = isRec(system.uses) && system.uses.max ? system.uses : null;
  system.uses = own ? { ...own, spent: use.used } : usesData(use, maxFormula, ctx);
}

/** «2d6», «1», «d8» → daño de dnd5e; null si no son dados sueltos o un número. */
export function damagePart(raw: unknown, type: string | undefined, bonus = ""): Rec | null {
  const dice = String(raw ?? "");
  const m = /^\s*(\d*)d(\d+)\s*$/.exec(dice);
  const types = type ? [type] : [];
  if (m) return { number: Number(m[1] || 1), denomination: Number(m[2]), bonus, types, custom: { enabled: false } };
  return /^\s*\d+\s*$/.test(dice) ? { types, custom: { enabled: true, formula: dice.trim() } } : null;
}
