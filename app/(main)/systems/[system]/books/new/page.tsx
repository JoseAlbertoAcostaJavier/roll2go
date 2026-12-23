import type { Metadata } from "next";
import BookForm from "@/app/components/systems/BookForm";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Crear libro de reglas" };

export default async function NewBookPage({ params }: { params: Promise<{ system: string }> }) {
  const { system } = await params;
  const base = `/systems/${encodeURIComponent(system)}`;
  await requireUser(`${base}/books/new`);
  return (
    <PageShell width="form">
      <PageHeader
        title="Crear libro de reglas"
        description="Reúne tu contenido casero en un libro y decide quién puede verlo y en qué campañas se usa."
        breadcrumb={<CompendiumCrumbs trail={[{ href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" }, { label: "Crear libro" }]} />}
      />
      <BookForm systemId={system} base={`${base}/books`} />
    </PageShell>
  );
}
