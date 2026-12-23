// Entradas del personaje que se exportan a FoundryVTT: especie, legado, trasfondo, clases, subclases, rasgos y dotes.
// Los rasgos salen de `derive`, que ya ha aplicado niveles, sustituciones y elecciones. Funciones puras.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Derived, FeatureUse } from "@/lib/rules/dnd2024/derive";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Dnd2024SheetV2, Named } from "@/lib/rules/dnd2024/sheet/sheet";
import { summarizeClasses } from "@/lib/rules/dnd2024/sheet/upgrade";
import { heldOptionalFeatures } from "@/lib/rules/dnd2024/levels/held";
import { ABILITIES, type Ability, type BackgroundData, type EntryKind, type Ref } from "@/lib/rules/types";
import { FEATURE_OPTION_LABELS } from "@/lib/rules/dnd2024/levels/featureChoices";
import type { ExportCatalog, ExportChoice, ExportEntry, ExportUse } from "@/lib/shared/foundryExport";
import { bbcodeToHtml } from "@/lib/utils/bbcodeHtml";
import { instanceId, uniqueIds } from "./ids";
import { impliedUses } from "./impliedUses";
import { exportTraits } from "./traits";

/** Datos del catálogo de una referencia; si la entrada ya no existe, su nombre guardado y nada más. */
export function exportCatalog(ref: Ref, entry: CatalogEntry | undefined, fallbackName: string): ExportCatalog {
  const base = { kind: ref.key.split(":")[0] as EntryKind, key: ref.key, bookId: ref.book };
  if (!entry) return { ...base, identifier: "", name: fallbackName || bareName(ref.key), nameEs: null, srd: false, data: null };
  const text = bbcodeToHtml(entry.descriptionEs || entry.description);
  return {
    ...base, identifier: entry.identifier, name: entry.name, nameEs: entry.nameEs, srd: entry.srd52,
    ...(text ? { text } : {}), data: entry.data ?? null, ...(entry.foundry ? { foundry: entry.foundry } : {}),
  };
}

const exportUse = (u: FeatureUse): ExportUse => ({ key: u.key, name: u.name, max: u.max, used: u.used, short: u.recovery.short });

// Opciones elegidas de cada rasgo, por la clave del rasgo. Las escritas a mano (`builtin`) no tienen entrada de catálogo
function exportChoices(sheet: Dnd2024SheetV2, entries: Map<string, CatalogEntry>): Map<string, ExportChoice[]> {
  const out = new Map<string, ExportChoice[]>();
  for (const c of sheet.levels.flatMap((l) => l.choices)) {
    if (c.type !== "featureOption") continue;
    const { ref, name } = c.value;
    const entry = ref.book === "builtin" ? null : exportCatalog(ref, entries.get(refKey(ref)), name);
    const choice = { key: ref.key, name: entry?.name ?? FEATURE_OPTION_LABELS[ref.key] ?? name, entry };
    out.set(c.source, [...(out.get(c.source) ?? []), choice]);
  }
  return out;
}

// Clase o subclase cuya progresión da un rasgo opcional («progression:maneuvers|battle master|fighter|xphb») y su nivel en ella
function optionGiver(sheet: Dnd2024SheetV2, option: { ref: Ref; level: number }): { instanceId: string | null; level: number } {
  const source = heldOptionalFeatures(sheet.levels).find((o) => refKey(o.ref) === refKey(option.ref) && o.level === option.level)?.source;
  const owner = source?.split("|").slice(1).join("|");
  const taken = sheet.levels[option.level - 1];
  for (const c of summarizeClasses(sheet.levels)) {
    for (const [kind, ref] of [["class", c.class.ref], ["subclass", c.subclass?.ref]] as const) {
      if (ref && ref.key === `${kind}:${owner}`) {
        return { instanceId: instanceId(ref, kind), level: taken && refKey(taken.class.ref) === refKey(c.class.ref) ? taken.classLevel : c.level };
      }
    }
  }
  return { instanceId: null, level: option.level };
}

export function exportEntries(sheet: Dnd2024SheetV2, d: Derived, entries: Map<string, CatalogEntry>): ExportEntry[] {
  const unique = uniqueIds();
  const choices = exportChoices(sheet, entries);
  const stats = {
    prof: d.proficiencyBonus, mods: Object.fromEntries(ABILITIES.map((a) => [a, d.abilities[a].mod])) as Record<Ability, number>,
  };
  const out: ExportEntry[] = [];
  const add = (ref: Ref, name: string, origin: string, extra: Pick<ExportEntry, "from" | "chosen"> = {}) => {
    const key = refKey(ref);
    const entry = entries.get(key);
    const uses = d.featureUses.filter((u) => u.key === key || u.owner === key).map(exportUse);
    const implied = !uses.length && /^(?:class|subclass)?feat/i.test(ref.key) && entry ? impliedUses(entry.description, stats) : null;
    if (implied) uses.push({ key, name: entry!.name, max: implied.max, used: 0, short: implied.short, formula: implied.formula });
    const traits = entry && /^(?:species|lineage):/.test(ref.key) ? exportTraits(entry, sheet.levels.length) : [];
    out.push({
      ...exportCatalog(ref, entry, name), instanceId: unique(instanceId(ref, origin)), ...extra,
      ...(uses.length ? { uses } : {}), ...(traits.length ? { traits } : {}),
    });
  };
  const addNamed = (n: Named, origin: string, extra?: Pick<ExportEntry, "from">) => add(n.ref, n.name, origin, extra);

  addNamed(sheet.species, "species");
  if (sheet.lineage) addNamed(sheet.lineage, "lineage", { from: { instanceId: instanceId(sheet.species.ref, "species"), level: 1 } });
  addNamed(sheet.background, "background");
  for (const c of summarizeClasses(sheet.levels)) {
    addNamed(c.class, "class");
    // La subclase se elige en el nivel de clase en que está su elección
    if (c.subclass) {
      const chosen = sheet.levels.find((l) => l.choices.some((x) => x.type === "subclass" && refKey(x.value.ref) === refKey(c.subclass!.ref)));
      addNamed(c.subclass, "subclass", { from: { instanceId: instanceId(c.class.ref, "class"), level: chosen?.classLevel ?? c.level } });
    }
  }
  // Dote de origen: la primera vez que sale en el nivel 1
  let originFeat = (entries.get(refKey(sheet.background.ref))?.data as BackgroundData | undefined)?.feat ?? sheet.background.feat ?? null;
  const fromOf = (g: Derived["features"][number], f: { ref: Ref; level: number }): NonNullable<ExportEntry["from"]> => {
    if ((g.source === "class" || g.source === "subclass") && g.ref) return { instanceId: instanceId(g.ref, g.source), level: f.level };
    if (g.source === "option") return optionGiver(sheet, f);
    if (originFeat && f.level === 1 && refKey(originFeat) === refKey(f.ref)) {
      originFeat = null;
      return { instanceId: instanceId(sheet.background.ref, "background"), level: 1 };
    }
    return { instanceId: null, level: f.level };
  };
  for (const g of d.features) {
    for (const f of g.features) {
      const chosen = choices.get(f.ref.key);
      const giver = g.source === "class" || g.source === "subclass" ? g.ref : null;
      add(f.ref, f.name, giver ? `${refKey(giver)}:${f.level}` : `${g.source}:${f.level}`, {
        from: fromOf(g, f),
        ...(chosen ? { chosen } : {}),
      });
    }
  }
  return out;
}
