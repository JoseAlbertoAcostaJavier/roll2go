import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { classFacets, filterGroups } from "@/lib/rules/dnd2024/optionFilters";
import { classIdOf, groupByBook } from "@/lib/rules/catalog/catalogPages";
import { classHref } from "@/lib/rules/catalog/slugs";
import { ABILITY_ABBR, ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import type { ClassData } from "@/lib/rules/types";
import { bannerSrc } from "@/lib/utils/icons";
import { systemById } from "@/lib/utils/systems";
import RoundIcon from "@/app/components/ui/RoundIcon";
import BookGroups, { type CatalogGroup } from "@/app/components/systems/BookGroups";
import CatalogCard from "@/app/components/systems/CatalogCard";
import CatalogHeader from "@/app/components/systems/CatalogHeader";

export const metadata: Metadata = { title: "Clases" };

const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`);

// Clases de los libros del usuario, agrupadas por libro (las reglas básicas primero); cada tarjeta lleva a su detalle
export default async function ClassesPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const [entries, core, keys] = await Promise.all([listFullEntries(books, "class"), coreBookIds(), bookKeysOf(books)]);
  const base = `/systems/${encodeURIComponent(id)}`;

  const groups: CatalogGroup[] = groupByBook(entries, books, core).map((g) => ({
    bookId: g.bookId,
    bookName: g.bookName,
    items: g.entries.map((e) => {
      const name = e.nameEs ?? e.name;
      const data = e.data as ClassData;
      const classId = classIdOf(e.ref.key);
      const href = classHref(id, e, keys);
      return {
        key: `${e.ref.book}:${e.ref.key}`,
        search: `${name} ${e.name}`,
        facets: classFacets(e),
        node: (
          <CatalogCard
            title={name}
            book={g.bookName}
            blurb={blurbFor("class", e.name)?.card ?? null}
            banner={bannerSrc("class", e.identifier || classId)}
            icon={<RoundIcon kind="class" id={e.identifier || classId} label={name} size={40} />}
            href={href}
            basic={e.srd52}
            tags={[
              `Dado de golpe d${data.hitDie}`,
              list(data.primaryAbility.map((a) => ABILITY_NAMES[a])),
              `Salvaciones ${data.saves.map((a) => ABILITY_ABBR[a]).join(" · ")}`,
            ]}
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
        title="Clases"
        subtitle="Lo que tu personaje sabe hacer: su papel en el grupo, sus dados de golpe y sus salvaciones."
      />
      <BookGroups groups={groups} searchLabel="Buscar clases" empty="No hay clases en tus libros." noun={["clase", "clases"]}
        filterGroups={filterGroups("class", groups.flatMap((g) => g.items.map((i) => i.facets ?? {})))}
      />
    </div>
  );
}
