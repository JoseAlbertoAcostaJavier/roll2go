// Qué se automatiza de lo importado y qué se le devuelve a cada objeto después: CAT lo sustituye casi entero. Puro.
import { applyBonus, isBonus } from "../convert/bonus";
import { isRec, MODULE_ID } from "../convert/context";
import { isGenericIcon } from "../convert/icons";
import type { ReportLine } from "../plan";
import type { ActorSnapshot, ImportedItem } from "../snapshot";
import type { Rec } from "../types";

/** Una automatización de las que ofrece CAT para un objeto. */
export type Automation = {
  source: string; rules?: string; version?: string; uuid?: string;
  /** De quién es, para distinguir las que se llaman igual: «class:druid», «race:elf»… */
  sourceType?: string;
  config?: Rec; scales?: { classIdentifier?: string }[];
};
/** Lo que se apunta en la marca de Roll2Go. `flags`: marcas («módulo.clave») que no tenía el objeto y trajo la automatización. */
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

export type Picked = {
  automation: Automation;
  /** Quién da el rasgo («subclass:soulknife»): CAT lo necesita para encontrar esta y no otra que se llame igual. */
  origin: string | null;
};

/**
 * La primera de la lista que sea de quien da el rasgo o, si no lo da una clase, de algo del personaje. `origins`: sus clases,
 * subclases, especie y trasfondo, como «class:druid». CAT vuelve a buscarla por su cuenta: si encontraría otra, no vale.
 */
export function pickAutomation(list: Automation[], owners: string[] | null, origins: string[]): Picked | null {
  const id = (origin: string) => origin.slice(origin.indexOf(":") + 1);
  const valid = owners ?? origins.map(id);
  const own = owners ? owners.flatMap((o) => origins.filter((x) => id(x) === o)) : origins;
  for (const automation of list) {
    const { source, rules, sourceType, config, scales } = automation;
    if (sourceType && !own.includes(sourceType)) continue;
    const ids = [config?.classIdentifier, config?.subclassIdentifier, ...(scales ?? []).map((s) => s.classIdentifier)].map(identifier);
    if (!ids.every((i) => i === null || valid.includes(i))) continue;
    const origin = sourceType ?? (owners ? (own[0] ?? null) : null);
    const found = list.find((a) => a.source === source && a.rules === rules && (!origin || !a.sourceType || a.sourceType === origin));
    if (found === automation) return { automation, origin };
  }
  return null;
}

/** Marcas de `flags` que no estaban en `had`. Lo que configura el jugador en CAT no cuenta: no lo trae la automatización. */
export function broughtFlags(flags: Rec, had: Rec): string[] {
  return Object.entries(flags).filter(([k]) => k !== MODULE_ID).flatMap(([k, v]) => {
    if (!isRec(v)) return k in had ? [] : [k];
    return Object.keys(v).filter((key) => !(key in rec(had[k]))).map((key) => `${k}.${key}`);
  }).filter((path) => path !== "cat.config" && path !== "cat.genericConfig");
}

const KEEP = ["requirements", "prerequisites", "ability", "prepared", "equipped", "attuned", "quantity", "container"];

/**
 * El objeto ya automatizado (`after`) con lo que había que conservar del de antes. `maxUses`: sus usos máximos, ya calculados.
 */
export function giveBack(before: Rec, after: Rec, maxUses: number | null): Rec {
  const had = rec(before.system);
  let system: Rec = { ...rec(after.system) };
  for (const k of KEEP) if (k in had) system[k] = had[k];
  if (isRec(had.type)) {
    system.type = { ...rec(system.type), ...("value" in had.type ? { value: had.type.value } : {}), ...(had.type.subtype ? { subtype: had.type.subtype } : {}) };
  }
  const spent = Number(rec(had.uses).spent ?? 0);
  // Si la automatización no lleva usos, se queda el contador que había: lo gastado se sigue viendo
  if (rec(had.uses).max && !rec(system.uses).max) system.uses = had.uses;
  else if (isRec(system.uses) && system.uses.max) system.uses = { ...system.uses, spent: maxUses === null ? spent : Math.min(spent, maxUses) };
  const text = rec(had.description).value;
  // CAT puede añadir debajo sus notas; si cambia el texto, vuelve el de Roll2Go
  if (typeof text === "string" && !String(rec(system.description).value ?? "").includes(text)) system.description = { ...rec(system.description), value: text };

  const hadFlags = rec(before.flags);
  // La automatización trae el objeto normal: vuelve su mejora
  const { bonus } = markOf(hadFlags);
  if (isBonus(bonus)) system = applyBonus(String(before.type), system, bonus);
  const brought = Object.fromEntries(Object.entries(rec(after.flags)).filter(([k]) => k !== MODULE_ID));
  const flags: Rec = { ...hadFlags };
  for (const [k, v] of Object.entries(brought)) flags[k] = isRec(v) && isRec(hadFlags[k]) ? { ...hadFlags[k], ...v } : v;
  // El origen que se le prestó para que CAT encontrara su automatización
  if (isRec(flags.dnd5e) && !("advancementOrigin" in rec(hadFlags.dnd5e))) {
    flags.dnd5e = Object.fromEntries(Object.entries(flags.dnd5e).filter(([k]) => k !== "advancementOrigin"));
  }
  const { source, version } = rec(rec(brought.cat).automation);
  const automation: AutomationMark = { source: String(source ?? ""), version: String(version ?? ""), flags: broughtFlags(flags, hadFlags) };
  flags[MODULE_ID] = { ...markOf(hadFlags), automation };

  const icon = typeof before.img === "string" ? before.img : null;
  return structuredClone({ ...after, name: before.name, folder: before.folder ?? null, img: isGenericIcon(icon) ? after.img : icon, system, flags });
}

/** Marcas que se conservan al sustituir un objeto: sin las que trajo su automatización, para que CAT no lo crea automatizado. */
export function cleanFlags(flags: Rec, mark: AutomationMark | null): Rec {
  const out = { ...flags };
  for (const path of ["cat.automation", ...(mark?.flags ?? [])]) {
    const [module, ...key] = path.split(".");
    const value = out[module];
    if (!key.length) delete out[module];
    else if (isRec(value) && key.join(".") in value) {
      const rest = Object.fromEntries(Object.entries(value).filter(([k]) => k !== key.join(".")));
      if (Object.keys(rest).length) out[module] = rest;
      else delete out[module];
    }
  }
  return out;
}

/** El informe con lo automatizado: `by`, quién automatiza cada `instanceId`; `failed`, los que no se han podido. */
export function withAutomation(report: ReportLine[], by: ReadonlyMap<string, string>, failed: ReadonlySet<string>): ReportLine[] {
  return report.map((line) => {
    const source = line.id && by.get(line.id);
    if (source) return { ...line, status: "automated", by: source, reasons: [] };
    return line.id && failed.has(line.id) ? { ...line, reasons: [...line.reasons, "automationFailed"] } : line;
  });
}
