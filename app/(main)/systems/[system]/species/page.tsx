import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { filterGroups, speciesFacets } from "@/lib/rules/dnd2024/optionFilters";
import { cardTraits, groupByBook, lineagesOf, traitNames } from "@/lib/rules/catalog/catalogPages";
import { speciesHref } from "@/lib/rules/catalog/slugs";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { bannerSrc } from "@/lib/utils/icons";
import { systemById } from "@/lib/utils/systems";
import BookGroups, { type CatalogGroup } from "@/app/components/systems/BookGroups";
import CatalogCard from "@/app/components/systems/CatalogCard";
import CatalogHeader from "@/app/components/systems/CatalogHeader";

export const metadata: Metadata = { title: "Especies" };

// Especies de los libros del usuario, agrupadas por libro (las reglas básicas primero); cada tarjeta lleva a su detalle
export default async function SpeciesPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const [entries, lineages, core, keys] = await Promise.all([listFullEntries(books, "species"), listFullEntries(books, "lineage"), coreBookIds(), bookKeysOf(books)]);
  // Los legados de cada especie cuentan para sus filtros (magia y resistencias), como en el creador

  const base = `/systems/${encodeURIComponent(id)}`;
  const groups: CatalogGroup[] = groupByBook(entries, books, core).map((g) => ({
    bookId: g.bookId,
    bookName: g.bookName,
    items: g.entries.map((e) => {
      const name = e.nameEs ?? e.name;
      const description = e.descriptionEs || e.description;
      return {
        key: `${e.ref.book}:${e.ref.key}`,
        search: `${name} ${e.name}`,
        facets: speciesFacets(e, lineagesOf(lineages, e)),
        node: (
          <CatalogCard
            title={name}
            book={g.bookName}
            blurb={blurbFor("species", e.name)?.card ?? null}
            banner={bannerSrc("species", bareName(e.ref.key))}
            tags={cardTraits(traitNames(description, name), 2)}
            href={speciesHref(id, e, keys)}
            basic={e.srd52}
          />
        ),
      };
    }),
  }));

  return (
    <div className="mx-auto max-w-app px-5 py-10 sm:py-12">
      <CatalogHeader
        systemHref={base}
        systemName={systemById(id)?.name ?? id}
        title="Especies"
        subtitle="Los pueblos y linajes que puede tener tu personaje, con sus rasgos de origen."
      />
      <BookGroups groups={groups} searchLabel="Buscar especies" empty="No hay especies en tus libros." noun={["especie", "especies"]}
        filterGroups={filterGroups("species", groups.flatMap((g) => g.items.map((i) => i.facets ?? {})))}
      />
    </div>
  );
}
