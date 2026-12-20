import { accentInsensitive, escapeRegex } from "@/lib/utils/utils";
import { searchTerms } from "@/lib/rules/catalog/search";
import { itemAliasFilter } from "@/lib/rules/catalog/itemSearch";
import type { EntryKind } from "@/lib/rules/types";

export function catalogSearchFilter(query: string, kind: EntryKind): Record<string, unknown> {
  const terms = searchTerms(query);
  if (!terms.length) return {};
  const names = { $and: terms.map((term) => {
    const raw = accentInsensitive(term);
    return { $or: [
      { nameLower: { $regex: escapeRegex(term) } },
      { name: { $regex: raw, $options: "i" } },
      { nameEs: { $regex: raw, $options: "i" } },
    ] };
  }) };
  const alias = kind === "item" ? itemAliasFilter(query) : null;
  return alias ? { $or: [names, alias] } : names;
}
