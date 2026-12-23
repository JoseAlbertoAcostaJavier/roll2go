// Contenido de un personaje de D&D 2024 para importarlo en FoundryVTT. No recalcula reglas: todo sale de `derive`, sin
// los efectos que dependen del momento. Función pura, sin acceso a datos ni a Next.
import { improvedName } from "../sheet/itemBonus";
import type { BookEdition, CatalogEntry } from "@/lib/rules/catalog/types";
import { derive, type Derived } from "@/lib/rules/dnd2024/derive";
import { chosenLanguageRefs, FIXED_LANGUAGE_NAMES_ES, fixedLanguages, languageName } from "@/lib/rules/dnd2024/creation/languages";
import { currentMasteries } from "@/lib/rules/dnd2024/levels/masteries";
import { bookEdition } from "@/lib/rules/catalog/bookGroups";
import { canEquip, itemUses } from "@/lib/rules/dnd2024/sheet/itemUse";
import { customOf } from "@/lib/rules/dnd2024/sheet/custom";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { CustomItem, Dnd2024SheetV2, InventoryItem } from "@/lib/rules/dnd2024/sheet/sheet";
import { statusOf } from "@/lib/rules/dnd2024/sheet/status";
import { summarizeClasses } from "@/lib/rules/dnd2024/sheet/upgrade";
import { normalizeName } from "@/lib/rules/schemas";
import { ABILITIES, type Ability, type ItemData, type SpeciesData } from "@/lib/rules/types";
import {
  FOUNDRY_FORMAT, FOUNDRY_FORMAT_VERSION, type ExportBook, type ExportClass, type ExportCustom, type ExportItem, type FoundryExport,
} from "@/lib/shared/foundryExport";
import { bbcodeToHtml } from "@/lib/utils/bbcodeHtml";
import { exportCatalog, exportEntries } from "./entries";
import { instanceId } from "./ids";
import { casterId, exportSpells } from "./spells";

export type ExportInput = {
  character: { id: string; name: string; pronouns: string[]; backstory: string; updatedAt: Date; hasPortrait: boolean; url: string };
  sheet: Dnd2024SheetV2;
  /** Las entradas de la hoja y las de sus conjuros. */
  entries: Map<string, CatalogEntry>;
  books: (ExportBook & { edition?: BookEdition | null })[];
  now: Date;
};

/**
 * La hoja sin efectos encendidos (Furia, Escudo, los del jugador). Con `items: false`, además sin nada equipado ni
 * sintonizado: en FoundryVTT los objetos aplican sus propios efectos y, si fueran sumados, contarían dos veces.
 */
export function neutralSheet(sheet: Dnd2024SheetV2, opts: { items: boolean }): Dnd2024SheetV2 {
  const custom = customOf(sheet);
  return {
    ...sheet,
    custom: { ...custom, activeEffects: [], effects: (custom.effects ?? []).map((e) => ({ ...e, active: false })) },
    inventory: opts.items ? sheet.inventory : {
      ...sheet.inventory, items: sheet.inventory.items.map((i) => ({ ...i, equipped: false, attuned: false })),
    },
  };
}

const scores = (d: Derived) => Object.fromEntries(ABILITIES.map((a) => [a, d.abilities[a].score])) as Record<Ability, number>;

// Los fijos de las clases, los elegidos y, al final, los del texto antiguo
function exportLanguages(sheet: Dnd2024SheetV2, entries: Map<string, CatalogEntry>): FoundryExport["proficiencies"]["languages"] {
  const levels = Object.fromEntries(summarizeClasses(sheet.levels).map((c) => [bareName(c.class.ref.key), c.level]));
  const all = [
    ...fixedLanguages(levels).map((key) => ({ key, bookId: null, name: FIXED_LANGUAGE_NAMES_ES[languageName(key)] ?? bareName(key) })),
    ...chosenLanguageRefs(sheet).map((r) => {
      const e = entries.get(refKey(r));
      return { key: r.key, bookId: r.book, name: e ? (e.nameEs ?? e.name) : bareName(r.key) };
    }),
    ...sheet.languages.split(/[,;\n]/).map((l) => l.trim()).filter(Boolean).map((name) => ({ key: null, bookId: null, name })),
  ];
  const seen = new Set<string>();
  return all.filter(({ name }) => !seen.has(normalizeName(name)) && seen.add(normalizeName(name)));
}

const exportClasses = (sheet: Dnd2024SheetV2): ExportClass[] => summarizeClasses(sheet.levels).map((c) => ({
  instanceId: instanceId(c.class.ref, "class"),
  subclass: c.subclass ? instanceId(c.subclass.ref, "subclass") : null,
  level: c.level,
  hp: sheet.levels.filter((l) => refKey(l.class.ref) === refKey(c.class.ref)).map((l) => (l.hp.method === "max" ? "max" : l.hp.value)),
}));

function exportItem(i: InventoryItem, entries: Map<string, CatalogEntry>): ExportItem {
  const entry = i.ref ? entries.get(refKey(i.ref)) : undefined;
  const uses = itemUses(entry);
  return {
    instanceId: i.id, entry: i.ref ? exportCatalog(i.ref, entry, improvedName(i.name, i.bonus, undefined)) : null, name: i.name, quantity: i.quantity,
    equipped: i.equipped, attuned: !!i.attuned, container: i.container ?? null, notes: i.notes,
    ...(i.bonus ? { bonus: i.bonus } : {}),
    ...(uses ? { uses: { max: uses.max, used: Math.min(i.used ?? 0, uses.max), kind: uses.kind } } : {}),
    ...(i.weight === undefined ? {} : { weight: i.weight }), ...(i.equipment === undefined ? {} : { equippable: i.equipment }),
    canEquip: i.ref ? canEquip(entry?.data as ItemData | undefined, i.ref.key) : !!i.equipment,
  };
}

function exportCustom(item: CustomItem): ExportCustom {
  if (item.kind !== "feature") {
    const { id, ...rest } = item;
    return { instanceId: id, ...rest };
  }
  const { id, description, ...rest } = item;
  return { instanceId: id, ...rest, text: bbcodeToHtml(description) };
}

export function buildFoundryExport({ character, sheet, entries, books, now }: ExportInput): FoundryExport {
  const own = derive(neutralSheet(sheet, { items: false }), entries);
  const d = derive(neutralSheet(sheet, { items: true }), entries);
  const custom = customOf(sheet);
  const status = statusOf(sheet);
  const exported = {
    entries: exportEntries(sheet, d, entries),
    spells: exportSpells(d, entries),
    inventory: sheet.inventory.items.map((i) => exportItem(i, entries)),
  };
  const usedBooks = new Set([
    ...exported.entries.flatMap((e) => [e.bookId, ...(e.chosen ?? []).flatMap((c) => c.entry?.bookId ?? [])]),
    ...exported.spells.map((e) => e.bookId), ...exported.inventory.flatMap((i) => i.entry?.bookId ?? []),
  ]);
  const speciesSizes = (entries.get(refKey(sheet.species.ref))?.data as SpeciesData | undefined)?.size ?? [];

  return {
    format: FOUNDRY_FORMAT,
    formatVersion: FOUNDRY_FORMAT_VERSION,
    exportedAt: now.toISOString(),
    system: { id: "dnd-2024" },
    character: {
      id: character.id, name: character.name, updatedAt: character.updatedAt.toISOString(), url: character.url,
      hasPortrait: character.hasPortrait,
      details: {
        pronouns: character.pronouns, alignment: sheet.alignment,
        size: sheet.speciesChoices.size ?? (speciesSizes.length === 1 ? speciesSizes[0] : null),
        age: sheet.age, gender: sheet.gender ?? "", eyes: sheet.eyes ?? "", hair: sheet.hair ?? "", skin: sheet.skin ?? "",
        height: sheet.height ?? "", weight: sheet.weight ?? "", faith: sheet.faith ?? "", appearance: sheet.appearance,
        personality: sheet.personality ?? "", ideals: sheet.ideals ?? "", bonds: sheet.bonds ?? "", flaws: sheet.flaws ?? "",
        organizations: sheet.organizations ?? "", allies: sheet.allies ?? "", enemies: sheet.enemies ?? "", notes: sheet.notes,
        backstory: bbcodeToHtml(character.backstory),
        extraNotes: custom.notes.map(({ title, text }) => ({ title, text })),
      },
    },
    books: books.filter((b) => usedBooks.has(b.id)).map(({ edition, ...b }) => ({ ...b, rules: bookEdition({ ...b, edition }) ?? (b.license === "own" ? "2024" : "2014") })),
    abilities: scores(own),
    proficiencies: {
      saves: own.saves.filter((s) => s.proficient).map((s) => s.ability),
      skills: Object.fromEntries(own.skills.flatMap((s) => {
        const level = s.proficiency || (s.half ? 0.5 : 0);
        return level ? [[s.id, level]] : [];
      })) as FoundryExport["proficiencies"]["skills"],
      armor: own.armor, weapons: own.weapons, tools: own.tools,
      languages: exportLanguages(sheet, entries),
      masteries: currentMasteries(sheet).map((r) => ({ key: r.key, bookId: r.book })),
    },
    defenses: own.defenses.map(({ kind, type }) => ({ kind, type })),
    darkvision: own.darkvision,
    speed: own.speed,
    classes: exportClasses(sheet),
    ...exported,
    coins: sheet.inventory.coins,
    otherPossessions: sheet.inventory.other,
    custom: custom.items.map(exportCustom),
    customEffects: (custom.effects ?? []).map(({ id, ...e }) => ({ instanceId: id, ...e })),
    customConditions: custom.conditions.map(({ id, ...c }) => ({ instanceId: id, ...c })),
    state: {
      xp: sheet.xp,
      hp: { current: d.hp.current, temp: d.hp.temp },
      slotsUsed: sheet.slotsUsed ?? {},
      hitDiceUsed: Object.fromEntries(summarizeClasses(sheet.levels).flatMap((c) => {
        const used = sheet.hitDiceUsed?.[refKey(c.class.ref)];
        return used ? [[instanceId(c.class.ref, "class"), used]] : [];
      })),
      exhaustion: status.exhaustion, inspiration: status.heroicInspiration, conditions: status.conditions,
      activeEffects: custom.activeEffects ?? [],
    },
    expected: {
      level: d.level, hpMax: d.hp.max, ac: d.ac, initiative: d.initiative, speed: d.speed, abilities: scores(d),
      saves: Object.fromEntries(d.saves.map((s) => [s.ability, s.total])) as Record<Ability, number>,
      skills: Object.fromEntries(d.skills.map((s) => [s.id, s.total])),
      spellDc: Object.fromEntries(d.spells.blocks.map((b) => [casterId(b), b.dc])),
      slots: d.spells.slots,
    },
  };
}
