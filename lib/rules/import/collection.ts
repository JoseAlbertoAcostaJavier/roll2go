// La colección pública de 5etools (libros oficiales, comunidad y Unearthed Arcana) en una sola lista. Módulo puro.
import { matchesTextSearch } from "@/lib/rules/catalog/search";
import type { BookEdition } from "@/lib/rules/catalog/types";
import type { EntryKind } from "@/lib/rules/types";
import { kindOfProp } from "./kinds";

export type CollectionRepo = "official" | "homebrew" | "unearthed-arcana";
/** `path`: `official:XPHB` o `repo:carpeta/Autor; Título.json`, su identificador en toda la web. `updatedAt`, en segundos. */
export type CollectionItem = { path: string; name: string; authors: string; sources: string[]; edition: BookEdition; kinds: EntryKind[]; updatedAt: number | null };
export type CollectionFilter = { q: string; kind: EntryKind | ""; edition: BookEdition | ""; repo: CollectionRepo | "" };

type Rec = Record<string, unknown>;
const rec = (v: unknown): Rec => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Rec) : {});
// Una carpeta y un archivo JSON, sin nada que cambie de sitio
const FILE = /^[\w-]+\/[^/\\]+\.json$/;
// Los rasgos sueltos no se importan sin su clase
const LOOSE = new Set<EntryKind>(["classFeature", "subclassFeature"]);

export const repoOf = (path: string) => path.slice(0, path.indexOf(":")) as CollectionRepo;

/** Une los índices públicos de un repositorio. Solo salen los archivos con algo que Roll2Go importa; lo que no se entiende se omite. */
export function joinIndexes(repo: Exclude<CollectionRepo, "official">, ix: { sources: unknown; props: unknown; meta: unknown; timestamps: unknown }): CollectionItem[] {
  const kinds = new Map<string, Set<EntryKind>>();
  for (const [prop, files] of Object.entries(rec(ix.props))) {
    const kind = kindOfProp(prop);
    if (!kind || LOOSE.has(kind)) continue;
    for (const file of Object.keys(rec(files))) if (FILE.test(file)) kinds.set(file, (kinds.get(file) ?? new Set()).add(kind));
  }
  const sources = new Map<string, string[]>();
  for (const [source, file] of Object.entries(rec(ix.sources))) if (typeof file === "string") sources.set(file, [...(sources.get(file) ?? []), source]);
  const [meta, times] = [rec(ix.meta), rec(ix.timestamps)];
  return [...kinds].map(([file, set]) => {
    const base = file.slice(file.indexOf("/") + 1);
    const title = base.replace(/\.json$/, "");
    const cut = title.indexOf(";");
    const { m, a } = rec(times[file]);
    return {
      path: `${repo}:${file}`, name: title.slice(cut + 1).trim(), authors: cut < 0 ? "" : title.slice(0, cut).trim(), sources: sources.get(file) ?? [],
      edition: rec(meta[base]).e === 1 ? "2024" : "2014", kinds: [...set], updatedAt: typeof m === "number" ? m : typeof a === "number" ? a : null,
    };
  });
}

/** Los que coinciden, con los oficiales primero y luego por nombre. */
export function filterCollection(items: CollectionItem[], f: CollectionFilter): CollectionItem[] {
  return items
    .filter((i) => (!f.kind || i.kinds.includes(f.kind)) && (!f.edition || i.edition === f.edition) && (!f.repo || repoOf(i.path) === f.repo)
      && matchesTextSearch(f.q, i.name, i.authors, ...i.sources))
    .sort((a, b) => Number(repoOf(b.path) === "official") - Number(repoOf(a.path) === "official") || a.name.localeCompare(b.name, "es"));
}
