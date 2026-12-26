import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import EntryForm from "@/app/components/systems/entries/EntryForm";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadBook } from "@/lib/server/books/bookAccess";
import { entryForEdit } from "@/lib/server/books/entries";
import { entryOptions } from "@/lib/server/books/entryOptions";
import { entryHref } from "@/lib/rules/catalog/slugs";
import { KIND_LABELS } from "@/lib/rules/entries/labels";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Editar contenido", robots: { index: false } };

export default async function EditEntryPage({ params }: { params: Promise<{ system: string; book: string; entry: string }> }) {
  const { system, book: id, entry: entryId } = await params;
  const base = `/systems/${encodeURIComponent(system)}`;
  const user = await requireUser(`${base}/books/${encodeURIComponent(id)}/entries/${encodeURIComponent(entryId)}/edit`);
  const [found, entry] = await Promise.all([loadBook(id, user.id), entryForEdit(user.id, id, entryId)]);
  if (!found || !entry || found.book.systemId !== system) notFound();
  const { kind, fields, name, description, lore, version, imported, images, edition } = entry;
  return (
    <PageShell width="form">
      <PageHeader
        title={KIND_LABELS[kind].edit}
        breadcrumb={<CompendiumCrumbs trail={[
          { href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" },
          { href: `${base}/books/${id}`, label: found.book.name }, { href: entryHref(system, id, entryId), label: name }, { label: "Editar" },
        ]} />}
      />
      {/* Con `key`, al volver a la página tras guardar no se queda lo escrito antes */}
      <EntryForm
        key={version} kind={kind} bookId={id} books={[{ id, name: found.book.name, edition }]} base={`${base}/books`} fields={fields} options={await entryOptions(kind, user.id, system)}
        initial={{ id: entryId, name, description, lore, version, imported, images }}
      />
    </PageShell>
  );
}
