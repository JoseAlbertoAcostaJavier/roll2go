import type { Metadata } from "next";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { featRow } from "@/lib/rules/catalog/featRows";
import { systemById } from "@/lib/utils/systems";
import FeatBrowser from "@/app/components/systems/FeatBrowser";

export const metadata: Metadata = { title: "Dotes" };

// Dotes de todos los libros que puede usar el usuario (los básicos y los que ha añadido), con el filtro del creador
export default async function FeatsPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  // El orden (por nombre o por nivel) lo pone el navegador
  const rows = (await listFullEntries(books, "feat")).map(featRow);

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={`/systems/${encodeURIComponent(id)}`} systemName={systemById(id)?.name ?? "Sistema"} title="Dotes" subtitle="Las de tus libros de reglas: busca por nombre, filtra por libro o categoría y ordénalas por nombre o por nivel." />
      <FeatBrowser rows={rows} />
    </div>
  );
}
