import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ImportWizard from "@/app/components/systems/import/ImportWizard";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { requireUser } from "@/lib/server/auth/currentUser";
import { IMPORT_SYSTEM } from "@/lib/server/books/importLinks";
import { isValidId } from "@/lib/server/ids";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Importar de 5etools" };

type Props = { params: Promise<{ system: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

// `?book=`: el libro propio en el que se va a importar. `?path=`: el libro de la colección que se abre directamente
export default async function ImportBookPage({ params, searchParams }: Props) {
  const { system } = await params;
  if (system !== IMPORT_SYSTEM) notFound();
  const { book, path } = await searchParams;
  const base = `/systems/${system}`;
  await requireUser(`${base}/books/import`);
  return (
    <PageShell width="form">
      <PageHeader
        title="Importar de 5etools"
        description="Trae a un libro tuyo clases, conjuros, criaturas y todo lo demás. El libro será privado; podrás usarlo en tus personajes y compartirlo con tus campañas."
        breadcrumb={<CompendiumCrumbs trail={[{ href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" }, { label: "Importar de 5etools" }]} />}
      />
      <ImportWizard base={`${base}/books`} bookId={typeof book === "string" && isValidId(book) ? book : ""} path={typeof path === "string" ? path.slice(0, 300) : ""} />
    </PageShell>
  );
}
