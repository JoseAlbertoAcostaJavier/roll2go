import type { Metadata } from "next";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { listFullEntries, namesOf, usableBooks } from "@/lib/server/catalog/catalog";
import { backgroundRefs, backgroundRow, sortBackgroundRows } from "@/lib/rules/catalog/backgroundRows";
import type { BackgroundData } from "@/lib/rules/types";
import { systemById } from "@/lib/utils/systems";
import BackgroundBrowser from "@/app/components/systems/BackgroundBrowser";

export const metadata: Metadata = { title: "Trasfondos" };

// Trasfondos de todos los libros que puede usar el usuario (los básicos y los que ha añadido), con los filtros del creador
export default async function BackgroundsPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const entries = await listFullEntries(books, "background");

  // Nombres (en español si los hay) de las dotes y los objetos del equipo, en una sola consulta
  const nameOf = await namesOf(entries.flatMap((e) => backgroundRefs(e.data as BackgroundData)));
  const rows = sortBackgroundRows(entries.map((e) => backgroundRow(e, nameOf)));

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={`/systems/${encodeURIComponent(id)}`} systemName={systemById(id)?.name ?? "Sistema"} title="Trasfondos" subtitle="Los de tus libros de reglas: busca por nombre o filtra por libro, habilidades, características que mejoran y dote de origen." />
      <BackgroundBrowser rows={rows} />
    </div>
  );
}
