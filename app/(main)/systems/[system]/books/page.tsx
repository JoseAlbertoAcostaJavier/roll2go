import type { Metadata } from "next";
import BooksBrowser from "@/app/components/systems/BooksBrowser";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { coreBookIds } from "@/lib/server/catalog/books";
import { listBookSummaries, usableBooks } from "@/lib/server/catalog/catalog";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Libros de reglas" };

// Libros que puede usar el usuario: los oficiales (Reglas básicas, oficiales y de terceros) y los caseros que ha creado
export default async function BooksPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const [summaries, core] = await Promise.all([listBookSummaries(books), coreBookIds()]);
  const base = `/systems/${encodeURIComponent(id)}`;

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={base} systemName={systemById(id)?.name ?? "Sistema"} title="Libros de reglas" subtitle="Los libros de tu biblioteca: las Reglas básicas, el contenido oficial y de terceros, y el que has creado tú." />
      <BooksBrowser books={summaries} core={core} base={`${base}/books`} userId={user?.id ?? null} />
    </div>
  );
}
