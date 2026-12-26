import "server-only";
import { linkableBooks } from "@/lib/server/books/entryRefs";
import { listEntries, listItemRows, usableBooks } from "@/lib/server/catalog/catalog";
import { casterOptions } from "@/lib/rules/catalog/spellCatalog";
import type { ItemRow } from "@/lib/rules/catalog/itemRows";
import type { EntryOption } from "@/lib/rules/catalog/types";
import type { FeatData } from "@/lib/rules/types";
import type { FormKind } from "@/lib/rules/entries/form";
import type { SpellListOption } from "@/lib/rules/dnd2024/spells/spellFilters";

/** Lo que el formulario de cada tipo ofrece del catálogo que puede usar su autor. */
export async function entryOptions(kind: FormKind, userId: string, systemId: string): Promise<{ classes?: SpellListOption[] }> {
  if (kind !== "spell") return {};
  const books = await usableBooks({ userId, systemId });
  return { classes: casterOptions(await listEntries({ books, kind: "class" })) };
}

/** Las dotes de origen y los objetos que puede citar un elemento de este libro. */
export async function linkOptions(bookId: string): Promise<{ feats: EntryOption[]; items: ItemRow[] }> {
  const books = await linkableBooks(bookId);
  const [feats, items] = await Promise.all([listEntries({ books, kind: "feat" }), listItemRows(books)]);
  return { feats: feats.filter((f) => (f.data as FeatData).category === "origin").map((f) => ({ ...f, data: null })), items };
}
