import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/server/auth/currentUser";
import { coreBookIds } from "@/lib/server/catalog/books";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { groupByBook, traitNames } from "@/lib/rules/catalog/catalogPages";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { portraitSrc } from "@/lib/utils/icons";
import { systemById } from "@/lib/utils/systems";
import BookGroups, { type CatalogGroup } from "@/app/components/systems/BookGroups";
import CatalogCard from "@/app/components/systems/CatalogCard";
import SpeciesDialog from "@/app/components/systems/SpeciesDialog";

export const metadata: Metadata = { title: "Especies" };

// Especies de los libros del usuario, agrupadas por libro (las reglas básicas primero)
export default async function SpeciesPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await requireUser(`/systems/${encodeURIComponent(id)}/species`);
  const books = await usableBooks({ userId: user.id, systemId: id });
  const [entries, core] = await Promise.all([listFullEntries(books, "species"), coreBookIds()]);

  const groups: CatalogGroup[] = groupByBook(entries, books, core).map((g) => ({
    bookId: g.bookId,
    bookName: g.bookName,
    items: g.entries.map((e) => {
      const name = e.nameEs ?? e.name;
      const description = e.descriptionEs || e.description;
      const traits = traitNames(description, name);
      return {
        key: `${e.ref.book}:${e.ref.key}`,
        search: `${name} ${e.name}`,
        node: (
          <CatalogCard
            title={name}
            book={g.bookName}
            blurb={blurbFor("species", e.name)?.card ?? null}
            portrait={portraitSrc("species", bareName(e.ref.key))}
            action={<SpeciesDialog name={name} book={g.bookName} description={description} translated={!!e.descriptionEs} />}
          >
            {traits.length > 0 && <><strong className="text-fg">Rasgos:</strong> {traits.join(", ")}</>}
          </CatalogCard>
        ),
      };
    }),
  }));

  return (
    <div className="mx-auto max-w-300 px-5 py-10">
      <Link href={`/systems/${encodeURIComponent(id)}`} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
        <ChevronLeft size={16} aria-hidden="true" /> {systemById(id)?.name}
      </Link>
      <h1 className="mb-6 font-heading text-3xl font-extrabold text-white">Especies</h1>
      <BookGroups groups={groups} searchLabel="Buscar especies" empty="No hay especies en tus libros." />
    </div>
  );
}
