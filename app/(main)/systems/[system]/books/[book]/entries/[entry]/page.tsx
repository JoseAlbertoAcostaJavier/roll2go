import { cache } from "react";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import EntryView from "@/app/components/systems/entries/EntryView";
import OwnEntryActions from "@/app/components/systems/entries/OwnEntryActions";
import ShareButton from "@/app/components/systems/ShareButton";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { loadBook } from "@/lib/server/books/bookAccess";
import { getBookEntry } from "@/lib/server/books/books";
import { bookKeysOf } from "@/lib/server/catalog/books";
import { getEntry, namesOf, usableBooks } from "@/lib/server/catalog/catalog";
import { backgroundRefs } from "@/lib/rules/catalog/backgroundRows";
import { monsterHref } from "@/lib/rules/catalog/slugs";
import { isFormKind } from "@/lib/rules/entries/form";
import { validateEntryData } from "@/lib/rules/schemas";
import type { BackgroundData } from "@/lib/rules/types";
import { systemById } from "@/lib/utils/systems";

type Props = { params: Promise<{ system: string; book: string; entry: string }> };

// Un elemento de un libro propio. Lo ve quien puede usar el libro; uno ya quitado, solo su autor
const load = cache(async (system: string, bookId: string, entryId: string) => {
  const user = await getCurrentUser();
  const found = await loadBook(bookId, user?.id ?? null);
  if (!found?.book.owner || found.book.systemId !== system) return null;
  if (!found.canEdit && !(await usableBooks({ userId: user?.id ?? null, systemId: system })).includes(bookId)) return null;
  const doc = await getBookEntry(bookId, entryId);
  if (!doc || !isFormKind(doc.kind) || (doc.superseded && !found.canEdit)) return null;
  const entry = await getEntry({ book: bookId, key: doc.key });
  if (!entry || !validateEntryData(doc.kind, entry.data).ok) return null;
  return {
    kind: doc.kind, entry, bookName: found.book.name as string, hidden: found.book.visibility !== "public",
    canChange: found.canEdit && !doc.superseded && !found.book.archived,
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { system, book, entry } = await params;
  const found = await load(system, book, entry);
  return { title: found ? (found.entry.nameEs ?? found.entry.name) : "Contenido", ...(!found || found.hidden ? { robots: { index: false } } : {}) };
}

export default async function EntryPage({ params }: Props) {
  const { system, book, entry: entryId } = await params;
  const found = await load(system, book, entryId);
  if (!found) notFound();
  const { kind, entry, bookName, canChange } = found;
  // Las criaturas tienen su página en el Bestiario
  if (kind === "monster") redirect(monsterHref(system, entry, await bookKeysOf([book])));
  const base = `/systems/${encodeURIComponent(system)}`;
  const nameOf = await namesOf(kind === "background" ? backgroundRefs(entry.data as BackgroundData) : []);
  const name = entry.nameEs ?? entry.name;
  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CompendiumCrumbs trail={[
        { href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" }, { href: `${base}/books/${book}`, label: bookName }, { label: name },
      ]} />
      <article aria-labelledby="entry-title" className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">
        <EntryView kind={kind} entry={entry} nameOf={nameOf} actions={canChange && <OwnEntryActions system={system} bookId={book} entryId={entryId} name={name} />} />
        <div className="mt-5 flex justify-center border-t border-line pt-4"><ShareButton /></div>
      </article>
    </div>
  );
}
