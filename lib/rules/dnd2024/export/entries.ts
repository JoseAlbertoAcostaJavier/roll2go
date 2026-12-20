// Entradas del personaje que se exportan a FoundryVTT: especie, legado, trasfondo, clases, subclases, rasgos y dotes.
// Los rasgos salen de `derive`, que ya ha aplicado niveles, sustituciones y elecciones. Funciones puras.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Derived, FeatureUse } from "@/lib/rules/dnd2024/derive";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Dnd2024SheetV2, Named } from "@/lib/rules/dnd2024/sheet/sheet";
import { summarizeClasses } from "@/lib/rules/dnd2024/sheet/upgrade";
import type { EntryKind, Ref } from "@/lib/rules/types";
import type { ExportCatalog, ExportEntry, ExportUse } from "@/lib/shared/foundryExport";
import { bbcodeToHtml } from "@/lib/utils/bbcodeHtml";
import { instanceId, uniqueIds } from "./ids";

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

export function exportEntries(sheet: Dnd2024SheetV2, d: Derived, entries: Map<string, CatalogEntry>): ExportEntry[] {
  const unique = uniqueIds();
  const out: ExportEntry[] = [];
  const add = (ref: Ref, name: string, origin: string, extra: Pick<ExportEntry, "from" | "chosen"> = {}) => {
    const key = refKey(ref);
    const uses = d.featureUses.filter((u) => u.key === key || u.owner === key).map(exportUse);
    out.push({
      ...exportCatalog(ref, entries.get(key), name), instanceId: unique(instanceId(ref, origin)), ...extra,
      ...(uses.length ? { uses } : {}),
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
  for (const g of d.features) {
    for (const f of g.features) {
      const giver = g.source === "class" || g.source === "subclass" ? g.ref : null;
      add(f.ref, f.name, giver ? `${refKey(giver)}:${f.level}` : `${g.source}:${f.level}`, {
        from: { instanceId: giver ? instanceId(giver, g.source) : null, level: f.level },
        ...(f.chosen?.length ? { chosen: f.chosen } : {}),
      });
    }
  }
  return out;
}
