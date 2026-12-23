// Qué se automatiza de lo importado y qué se le devuelve a cada objeto después: CAT lo sustituye casi entero. Puro.
import { isRec, MODULE_ID } from "../convert/context";
import { isGenericIcon } from "../convert/icons";
import type { ReportLine } from "../plan";
import type { ActorSnapshot, ImportedItem } from "../snapshot";
import type { Rec } from "../types";

/** Una automatización de las que ofrece CAT para un objeto. */
export type Automation = {
  source: string; rules?: string; version?: string; uuid?: string;
  config?: Rec; scales?: { classIdentifier?: string }[];
};
/** Lo que se apunta en la marca de Roll2Go. `flags`: módulos cuyas marcas no tenía el objeto y trajo la automatización. */
export type AutomationMark = { source: string; version: string; flags: string[] };

const rec = (v: unknown): Rec => (isRec(v) ? v : {});
const markOf = (flags: Rec): Rec => rec(flags[MODULE_ID]);

/** Quién automatiza ahora el objeto, según CAT. */
export function liveSource(flags: Rec): string | null {
  const { source } = rec(rec(flags.cat).automation);
  return typeof source === "string" ? source : null;
}

/** Lo de libros oficiales que sigue como llegó. Lo personalizado y lo de libros propios no lleva `source5e`. */
export function candidates(snapshot: ActorSnapshot): ImportedItem[] {
  return [...snapshot.items.values()].filter((i) => {
    const mark = markOf(i.flags);
    // Con `automation` y sin estar automatizado, alguien se la quitó en CAT: no se vuelve a poner
    return isRec(mark.source5e) && !i.pushed && !i.edited && i.type !== "class" && i.type !== "subclass" && !mark.automation && !liveSource(i.flags);
  });
}

/** Identificadores de la clase y la subclase que dan el rasgo; `null` si no es un rasgo de clase. */
export function ownersOf(flags: Rec): string[] | null {
  const mark = markOf(flags);
  if (Array.isArray(mark.owners)) return mark.owners.map(String);
  return ["classFeature", "subclassFeature"].includes(String(rec(mark.source5e).kind)) ? [] : null;
}

const identifier = (v: unknown): string | null => {
  const value = isRec(v) ? (v.default ?? v.value) : v;
  return typeof value === "string" && value ? value : null;
};

/** La primera de la lista que sea de la clase del rasgo o, si no lo da una clase, de alguna del personaje. */
export function pickAutomation(list: Automation[], owners: string[] | null, classes: string[]): Automation | null {
  const valid = owners ?? classes;
  return list.find((a) => [a.config?.classIdentifier, a.config?.subclassIdentifier, ...(a.scales ?? []).map((s) => s.classIdentifier)]
    .map(identifier).every((id) => id === null || valid.includes(id))) ?? null;
}

const KEEP = ["requirements", "prerequisites", "ability", "prepared", "equipped", "attuned", "quantity", "container"];

/**
 * El objeto ya automatizado (`after`) con lo que había que conservar del de antes. `maxUses`: sus usos máximos, ya calculados.
 */
export function giveBack(before: Rec, after: Rec, maxUses: number | null): Rec {
  const had = rec(before.system);
  const system: Rec = { ...rec(after.system) };
  for (const k of KEEP) if (k in had) system[k] = had[k];
  if (isRec(had.type)) {
    system.type = { ...rec(system.type), ...("value" in had.type ? { value: had.type.value } : {}), ...(had.type.subtype ? { subtype: had.type.subtype } : {}) };
  }
  const spent = Number(rec(had.uses).spent ?? 0);
  if (isRec(system.uses) && system.uses.max) system.uses = { ...system.uses, spent: maxUses === null ? spent : Math.min(spent, maxUses) };
  const text = rec(had.description).value;
  // CAT puede añadir debajo sus notas; si cambia el texto, vuelve el de Roll2Go
  if (typeof text === "string" && !String(rec(system.description).value ?? "").includes(text)) system.description = { ...rec(system.description), value: text };

  const hadFlags = rec(before.flags);
  const brought = Object.fromEntries(Object.entries(rec(after.flags)).filter(([k]) => k !== MODULE_ID));
  const flags: Rec = { ...hadFlags };
  for (const [k, v] of Object.entries(brought)) flags[k] = isRec(v) && isRec(hadFlags[k]) ? { ...hadFlags[k], ...v } : v;
  const { source, version } = rec(rec(brought.cat).automation);
  const automation: AutomationMark = { source: String(source ?? ""), version: String(version ?? ""), flags: Object.keys(brought).filter((k) => !(k in hadFlags)) };
  flags[MODULE_ID] = { ...markOf(hadFlags), automation };

  const icon = typeof before.img === "string" ? before.img : null;
  return structuredClone({ ...after, name: before.name, folder: before.folder ?? null, img: isGenericIcon(icon) ? after.img : icon, system, flags });
}

/** Marcas que se conservan al sustituir un objeto: sin las que trajo su automatización, para que CAT no lo crea automatizado. */
export function cleanFlags(flags: Rec, mark: AutomationMark | null): Rec {
  const { cat, ...rest } = Object.fromEntries(Object.entries(flags).filter(([k]) => k === "cat" || !mark?.flags?.includes(k)));
  const config = Object.fromEntries(Object.entries(rec(cat)).filter(([k]) => k === "config" || k === "genericConfig"));
  return Object.keys(config).length ? { ...rest, cat: config } : rest;
}

/** El informe con lo automatizado: `by`, quién automatiza cada `instanceId`; `failed`, los que no se han podido. */
export function withAutomation(report: ReportLine[], by: ReadonlyMap<string, string>, failed: ReadonlySet<string>): ReportLine[] {
  return report.map((line) => {
    const source = line.id && by.get(line.id);
    if (source) return { ...line, status: "automated", by: source, reasons: [] };
    return line.id && failed.has(line.id) ? { ...line, reasons: [...line.reasons, "automationFailed"] } : line;
  });
}
