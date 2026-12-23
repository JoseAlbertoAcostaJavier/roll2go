// Rasgos de una especie por separado: el catálogo guarda su texto junto, con el nombre de cada uno en negrita. Funciones puras.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import esTraits from "@/lib/rules/i18n/es-species-traits.json";
import type { ExportTrait } from "@/lib/shared/foundryExport";
import { bbcodeToHtml } from "@/lib/utils/bbcodeHtml";

const SPANISH = esTraits as Record<string, string>;

// Solo describen a la especie: FoundryVTT ya lo guarda en ella o en la ficha
const DESCRIPTIVE = new Set(["age", "alignment", "size", "speed", "creature type", "language", "languages", "ability score increase"]);

// «When you reach character level 3, …» al empezar: el rasgo no se tiene hasta ese nivel
const FROM_LEVEL = /^(?:when you reach|once you reach|starting at|beginning at) (?:character level (\d+)|(\d+)(?:st|nd|rd|th) level)\b/i;

/** Texto de cada rasgo, sin su título, en el orden en que salen. Las negritas con otro nombre se quedan dentro. */
export function splitTraits(bbcode: string, names: string[]): Map<string, string> {
  const found = names.flatMap((name) => {
    const title = `[b]${name}.[/b]`;
    const at = bbcode.indexOf(title);
    return at < 0 ? [] : [{ name, at, from: at + title.length }];
  }).sort((a, b) => a.at - b.at);
  return new Map(found.map((f, i) => [f.name, bbcode.slice(f.from, found[i + 1]?.at).trim()]));
}

type FoundryTrait = { name: string } & Record<string, unknown>;

/** Los rasgos que tiene un personaje de ese nivel. En un legado, solo los que traen datos de FoundryVTT: su texto ya va en él. */
export function exportTraits(entry: CatalogEntry, level: number): ExportTrait[] {
  const book = (entry.foundry as { traits?: FoundryTrait[] } | null)?.traits ?? [];
  const dataOf = (name: string): Pick<ExportTrait, "foundry"> => {
    const { name: _name, ...foundry } = book.find((t) => t.name === name) ?? { name: "" }; // eslint-disable-line @typescript-eslint/no-unused-vars
    return Object.keys(foundry).length ? { foundry } : {};
  };
  if (entry.ref.key.startsWith("lineage:")) return book.map((t) => ({ name: t.name, nameEs: null, text: "", ...dataOf(t.name) }));

  const names = (entry.data as { traits?: string[] } | null)?.traits ?? [];
  const english = splitTraits(entry.description, names);
  const spanish = splitTraits(entry.descriptionEs, names.flatMap((n) => SPANISH[n] ?? []));
  return names.flatMap((name) => {
    const text = english.get(name) ?? "";
    const from = FROM_LEVEL.exec(text);
    if (DESCRIPTIVE.has(name.toLowerCase()) || Number(from?.[1] ?? from?.[2] ?? 0) > level) return [];
    const translated = spanish.get(SPANISH[name]);
    return [{ name, nameEs: translated === undefined ? null : SPANISH[name], text: bbcodeToHtml(translated ?? text), ...dataOf(name) }];
  });
}
