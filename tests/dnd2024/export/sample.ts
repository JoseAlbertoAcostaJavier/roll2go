// Personajes de prueba para la exportación a FoundryVTT.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { buildFoundryExport, type ExportInput } from "@/lib/rules/dnd2024/export";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Dnd2024SheetV2, Named } from "@/lib/rules/dnd2024/sheet/sheet";
import { B, buildCatalog, ref } from "../fixtureCatalog";

export { B, ref };

const named = (key: string, name: string): Named => ({ ref: ref(key), name });

const base = (): Omit<Dnd2024SheetV2, "levels"> => ({
  version: 2,
  species: named("species:elf|xphb", "Elfo"),
  lineage: null,
  background: { ...named("background:acolyte|xphb", "Acólito"), abilities: { int: 2, wis: 1 }, equipment: "A" },
  abilityMethod: "standard",
  baseAbilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  rolls: null,
  speciesChoices: { skills: ["perception"], size: null },
  alignment: "", appearance: "", age: "", languages: "", notes: "", xp: 0,
  hp: { max: null, current: 5, temp: 0 },
  classesSummary: [],
  inventory: { items: [], coins: { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 }, other: "" },
  prepared: {}, spellbookExtra: [], slotsUsed: {}, weaponMasteries: [], hitDiceUsed: {},
});

/** Mago 2, elfo drow, Acólito: un truco, un conjuro preparado y otro solo en el libro. */
export function wizard(extra: Partial<Dnd2024SheetV2> = {}): Dnd2024SheetV2 {
  const cls = named("class:wizard|xphb", "Mago");
  return {
    ...base(),
    lineage: named("lineage:drow|xphb", "Drow"),
    prepared: { "class:wizard|xphb": [ref("spell:shield|xphb")] },
    slotsUsed: { "1": 2 },
    levels: [
      {
        n: 1, class: cls, classLevel: 1, hp: { method: "max", value: 6 },
        choices: [{
          type: "spells", source: "spells",
          value: {
            class: cls.ref, cantrips: [named("spell:fire bolt|xphb", "Descarga de fuego")],
            spells: [named("spell:magic missile|xphb", "Proyectil mágico"), named("spell:shield|xphb", "Escudo")],
          },
        }],
      },
      { n: 2, class: cls, classLevel: 2, hp: { method: "average", value: 4 }, choices: [] },
    ],
    ...extra,
  };
}

/** Brujo 1 sin legado: un truco y dos conjuros conocidos. */
export function warlock(extra: Partial<Dnd2024SheetV2> = {}): Dnd2024SheetV2 {
  const cls = named("class:warlock|xphb", "Brujo");
  return {
    ...base(),
    levels: [{
      n: 1, class: cls, classLevel: 1, hp: { method: "max", value: 8 },
      choices: [{
        type: "spells", source: "spells",
        value: {
          class: cls.ref, cantrips: [named("spell:eldritch blast|xphb", "Estallido")],
          spells: [named("spell:hex|xphb", "Maleficio"), named("spell:charm person|xphb", "Hechizar persona")],
        },
      }],
    }],
    ...extra,
  };
}

/** Añade conjuros al catálogo de prueba (que solo trae Bola de fuego), con su nivel. */
export function withSpells(cat: Map<string, CatalogEntry>, levels: Record<string, number>): Map<string, CatalogEntry> {
  const fireball = cat.get(refKey(ref("spell:fireball|xphb")))!;
  const out = new Map(cat);
  for (const [key, level] of Object.entries(levels)) {
    out.set(refKey(ref(key)), {
      ...fireball, ref: ref(key), name: key.replace(/^spell:|\|.*$/g, ""), data: { ...(fireball.data as object), level },
    });
  }
  return out;
}

export const wizardEntries = withSpells(buildCatalog(["class-wizard.json"]), {
  "spell:fire bolt|xphb": 0, "spell:dancing lights|xphb": 0,
  "spell:shield|xphb": 1, "spell:magic missile|xphb": 1, "spell:faerie fire|xphb": 1,
});
export const warlockEntries = withSpells(buildCatalog(["class-warlock.json"]), {
  "spell:eldritch blast|xphb": 0, "spell:hex|xphb": 1, "spell:charm person|xphb": 1,
});

/** `instanceId` de la clase de Mago del personaje de prueba. */
export const CLASS = `${B}:class:wizard|xphb@class`;

export const build = (sheet = wizard(), entries = wizardEntries, book: Partial<ExportInput["books"][number]> = {}) => buildFoundryExport({
  character: {
    id: "p1", name: "Gromar", pronouns: ["he"], backstory: "[b]Hola[/b]", updatedAt: new Date("2026-12-20T10:00:00Z"),
    hasPortrait: false, url: "http://localhost:3000/characters/p1",
  },
  sheet, entries,
  books: [
    { id: B, key: "XPHB", name: "Manual", license: "official", attribution: "", ...book },
    { id: "otro", key: "XGE", name: "Otro", license: "official", attribution: "" },
  ],
  now: new Date("2026-12-20T11:00:00Z"),
});
