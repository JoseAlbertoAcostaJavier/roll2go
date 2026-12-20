import { escapeRegex } from "@/lib/utils/utils";
import { matchesTextSearch } from "./search";

// Nombres habituales alternativos: la etiqueta del catálogo conserva su traducción.
// La clave sin fuente permite encontrar también las ediciones de otros libros.
const ALIASES: Record<string, string[]> = {
  "healer's kit": ["kit de sanador", "kit de curandero", "suministro de curandero", "suministros de curandero", "botiquín"],
  "climber's kit": ["kit de escalada", "kit de escalador"],
  "disguise kit": ["kit de disfraz", "kit de disfraces"],
  "forgery kit": ["kit de falsificación", "kit de falsificador"],
  "herbalism kit": ["kit de herboristería", "kit de herborista"],
  "poisoner's kit": ["kit de venenos", "kit de envenenador"],
  "burglar's pack": ["kit de ladrón", "equipo de ladrón"],
  "diplomat's pack": ["kit de diplomático", "equipo de diplomático"],
  "dungeoneer's pack": ["kit de explorador de mazmorras", "equipo de explorador de mazmorras"],
  "entertainer's pack": ["kit de artista", "equipo de artista"],
  "explorer's pack": ["kit de explorador", "kit de aventurero", "paquete de aventurero", "equipo de aventurero", "equipo de explorador"],
  "priest's pack": ["kit de sacerdote", "equipo de sacerdote"],
  "scholar's pack": ["kit de erudito", "equipo de erudito"],
};

export function itemSearchAliases(key: string): string[] {
  return ALIASES[key.replace(/^item:/, "").split("|")[0]] ?? [];
}

/** Solo aliases; los nombres usan la búsqueda común a todas las entradas. */
export function itemAliasFilter(query: string) {
  const names = Object.entries(ALIASES)
    .filter(([, aliases]) => aliases.some((alias) => matchesTextSearch(query, alias)))
    .map(([name]) => escapeRegex(name));
  return names.length ? { key: { $regex: `^item:(?:${names.join("|")})\\|` } } : null;
}
