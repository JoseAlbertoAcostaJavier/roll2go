import type { Metadata } from "next";
import { notFound } from "next/navigation";
import BookForm from "@/app/components/systems/BookForm";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";
import { bookForEdit } from "@/lib/server/books/books";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Editar libro de reglas" };

export default async function EditBookPage({ params }: { params: Promise<{ system: string; book: string }> }) {
  const { system, book: id } = await params;
  const base = `/systems/${encodeURIComponent(system)}`;
  const user = await requireUser(`${base}/books/${encodeURIComponent(id)}/edit`);
  const book = await bookForEdit(user.id, id);
  if (!book || book.systemId !== system) notFound();
  return (
    <PageShell width="form">
      <PageHeader
        title="Editar libro de reglas"
        breadcrumb={<CompendiumCrumbs trail={[
          { href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" },
          { href: `${base}/books/${id}`, label: book.name }, { label: "Editar" },
        ]} />}
      />
      <BookForm systemId={system} base={`${base}/books`} initial={book} />
    </PageShell>
  );
}
