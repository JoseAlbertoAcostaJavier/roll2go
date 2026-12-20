import type { Metadata } from "next";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import SpellBrowser from "@/app/components/systems/SpellBrowser";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { listEntries, listSpells, usableBooks } from "@/lib/server/catalog/catalog";
import { catalogSpells, spellListOptions } from "@/lib/rules/catalog/spellCatalog";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Conjuros" };

// Conjuros de todos los libros que puede usar el usuario (los básicos y los que ha añadido), con los filtros, las filas y la
// ficha de conjuro del creador
export default async function SpellsPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const [options, classes] = await Promise.all([listSpells(books), listEntries({ books, kind: "class" })]);
  const spells = catalogSpells(options);

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={`/systems/${encodeURIComponent(id)}`} systemName={systemById(id)?.name ?? "Sistema"} title="Conjuros" subtitle="Los de tus libros de reglas: busca por nombre o filtra por nivel, clase, escuela y etiquetas." />
      {spells.length === 0
        ? <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">No hay conjuros en tus libros.</p>
        : <SpellBrowser spells={spells} classes={spellListOptions(spells, classes)} />}
    </div>
  );
}
