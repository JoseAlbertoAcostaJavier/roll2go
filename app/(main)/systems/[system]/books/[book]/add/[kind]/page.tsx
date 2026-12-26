import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import EntryForm from "@/app/components/systems/entries/EntryForm";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";
import { listMyBooks } from "@/lib/server/books/books";
import { blankFields } from "@/lib/server/books/entries";
import { entryOptions } from "@/lib/server/books/entryOptions";
import { isFormKind } from "@/lib/rules/entries/form";
import { KIND_LABELS } from "@/lib/rules/entries/labels";
import { hasBookEdition } from "@/lib/shared/bookAccess";
import { systemById } from "@/lib/utils/systems";

type Props = { params: Promise<{ system: string; book: string; kind: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  return { title: isFormKind(kind) ? KIND_LABELS[kind].add : "Añadir contenido", robots: { index: false } };
}

export default async function AddEntryPage({ params }: Props) {
  const { system, book: id, kind } = await params;
  if (!isFormKind(kind) || !hasBookEdition(system)) notFound();
  const base = `/systems/${encodeURIComponent(system)}`;
  const user = await requireUser(`${base}/books/${encodeURIComponent(id)}/add/${kind}`);
  const books = (await listMyBooks(user.id, system)).filter((b) => !b.archived)
    .map((b) => ({ id: String(b._id), name: b.name as string, edition: b.edition === "2014" ? "2014" as const : "2024" as const }))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));
  const book = books.find((b) => b.id === id);
  if (!book) notFound();
  return (
    <PageShell width="form">
      <PageHeader
        title={KIND_LABELS[kind].add}
        breadcrumb={<CompendiumCrumbs trail={[
          { href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" },
          { href: `${base}/books/${id}`, label: book.name }, { label: KIND_LABELS[kind].add },
        ]} />}
      />
      <EntryForm kind={kind} bookId={id} books={books} base={`${base}/books`} fields={blankFields(kind)} options={await entryOptions(kind, user.id, system)} />
    </PageShell>
  );
}
