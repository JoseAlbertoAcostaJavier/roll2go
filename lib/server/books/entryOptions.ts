import "server-only";
import { listEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { casterOptions } from "@/lib/rules/catalog/spellCatalog";
import type { FormKind } from "@/lib/rules/entries/form";
import type { SpellListOption } from "@/lib/rules/dnd2024/spells/spellFilters";

/** Lo que el formulario de cada tipo ofrece del catálogo que puede usar su autor. */
export async function entryOptions(kind: FormKind, userId: string, systemId: string): Promise<{ classes?: SpellListOption[] }> {
  if (kind !== "spell") return {};
  const books = await usableBooks({ userId, systemId });
  return { classes: casterOptions(await listEntries({ books, kind: "class" })) };
}
