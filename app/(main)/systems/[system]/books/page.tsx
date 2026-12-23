import type { Metadata } from "next";
import Link from "next/link";
import { FileDown, Plus } from "lucide-react";
import BooksBrowser from "@/app/components/systems/BooksBrowser";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import { primaryButton, secondaryButton } from "@/app/components/ui/formStyles";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { coreBookIds, listedBookIds } from "@/lib/server/catalog/books";
import { IMPORT_SYSTEM } from "@/lib/server/books/importLinks";
import { listBookSummaries } from "@/lib/server/catalog/catalog";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Libros de reglas" };

// Los oficiales (Reglas básicas, oficiales y de terceros), los caseros del usuario y los que otros comparten: públicos o de
// sus amigos. Verlos no es usarlos: en un personaje solo valen los de `usableBooks`
export default async function BooksPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await listedBookIds(user?.id ?? null, id);
  const [summaries, core] = await Promise.all([listBookSummaries(books), coreBookIds()]);
  const base = `/systems/${encodeURIComponent(id)}`;

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader
        systemHref={base} systemName={systemById(id)?.name ?? "Sistema"} title="Libros de reglas"
        subtitle="Las Reglas básicas, el contenido oficial y de terceros, y los libros caseros: los tuyos y los que otros comparten."
        actions={user && (
          <>
            {id === IMPORT_SYSTEM && <Link href={`${base}/books/import`} className={secondaryButton}><FileDown size={18} aria-hidden="true" /> Importar</Link>}
            <Link href={`${base}/books/new`} className={primaryButton}><Plus size={18} aria-hidden="true" /> Crear libro</Link>
          </>
        )}
      />
      <BooksBrowser books={summaries} core={core} base={`${base}/books`} userId={user?.id ?? null} />
    </div>
  );
}
