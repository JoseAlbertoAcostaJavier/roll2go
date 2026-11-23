import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { featRow } from "@/lib/rules/catalog/featRows";
import { systemById } from "@/lib/utils/systems";
import FeatBrowser from "@/app/components/systems/FeatBrowser";
import { pageTitle } from "@/app/components/ui/formStyles";

export const metadata: Metadata = { title: "Dotes" };

// Dotes de todos los libros que puede usar el usuario (los básicos y los que ha añadido), con el filtro del creador
export default async function FeatsPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  // El orden (por nombre o por nivel) lo pone el navegador
  const rows = (await listFullEntries(books, "feat")).map(featRow);

  return (
    <div className="mx-auto max-w-300 px-5 py-10">
      <Link href={`/systems/${encodeURIComponent(id)}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
        <ChevronLeft size={16} aria-hidden="true" /> {systemById(id)?.name}
      </Link>
      <h1 className={pageTitle}>Dotes</h1>
      <p className="mb-6 mt-1 text-sm text-muted">
        Las de tus libros de reglas: busca por nombre, filtra por libro o categoría y ordénalas por nombre o por nivel.
      </p>
      <FeatBrowser rows={rows} />
    </div>
  );
}
