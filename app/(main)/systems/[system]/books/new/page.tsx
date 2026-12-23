import type { Metadata } from "next";
import Link from "next/link";
import { FileDown } from "lucide-react";
import BookForm from "@/app/components/systems/BookForm";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { secondaryButton } from "@/app/components/ui/formStyles";
import { IMPORT_SYSTEM } from "@/lib/server/books/importLinks";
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
        actions={system === IMPORT_SYSTEM && <Link href={`${base}/books/import`} className={secondaryButton}><FileDown size={18} aria-hidden="true" /> Importar de 5etools</Link>}
        breadcrumb={<CompendiumCrumbs trail={[{ href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" }, { label: "Crear libro" }]} />}
      />
      <BookForm systemId={system} base={`${base}/books`} />
    </PageShell>
  );
}
