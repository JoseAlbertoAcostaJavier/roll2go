import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/server/auth/currentUser";
import { coreBookIds } from "@/lib/server/catalog/books";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { classIdOf, groupByBook } from "@/lib/rules/catalog/catalogPages";
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import type { ClassData } from "@/lib/rules/types";
import { portraitSrc } from "@/lib/utils/icons";
import { systemById } from "@/lib/utils/systems";
import RoundIcon from "@/app/components/ui/RoundIcon";
import BookGroups, { type CatalogGroup } from "@/app/components/systems/BookGroups";
import CatalogCard from "@/app/components/systems/CatalogCard";
import { catalogButton } from "@/app/components/systems/catalogStyles";

export const metadata: Metadata = { title: "Clases" };

const list = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`);

// Clases de los libros del usuario, agrupadas por libro (las reglas básicas primero); cada tarjeta lleva a su detalle
export default async function ClassesPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await requireUser(`/systems/${encodeURIComponent(id)}/classes`);
  const books = await usableBooks({ userId: user.id, systemId: id });
  const [entries, core] = await Promise.all([listFullEntries(books, "class"), coreBookIds()]);
  const base = `/systems/${encodeURIComponent(id)}`;

  const groups: CatalogGroup[] = groupByBook(entries, books, core).map((g) => ({
    bookId: g.bookId,
    bookName: g.bookName,
    items: g.entries.map((e) => {
      const name = e.nameEs ?? e.name;
      const data = e.data as ClassData;
      const classId = classIdOf(e.ref.key);
      const href = `${base}/classes/${encodeURIComponent(classId)}?book=${encodeURIComponent(e.ref.book)}`;
      return {
        key: `${e.ref.book}:${e.ref.key}`,
        search: `${name} ${e.name}`,
        node: (
          <CatalogCard
            title={name}
            book={g.bookName}
            blurb={blurbFor("class", e.name)?.card ?? null}
            portrait={portraitSrc("class", e.identifier || classId)}
            icon={<RoundIcon kind="class" id={e.identifier || classId} label={name} size={40} />}
            action={<Link href={href} className={catalogButton}>Ver detalles<span className="sr-only"> de {name}</span></Link>}
          >
            <dl className="space-y-0.5">
              <div><dt className="inline font-semibold text-fg">{data.primaryAbility.length > 1 ? "Características principales" : "Característica principal"}: </dt><dd className="inline">{list(data.primaryAbility.map((a) => ABILITY_NAMES[a]))}</dd></div>
              <div><dt className="inline font-semibold text-fg">Dado de golpe: </dt><dd className="inline">d{data.hitDie}</dd></div>
              <div><dt className="inline font-semibold text-fg">Salvaciones: </dt><dd className="inline">{list(data.saves.map((a) => ABILITY_NAMES[a]))}</dd></div>
            </dl>
          </CatalogCard>
        ),
      };
    }),
  }));

  return (
    <div className="mx-auto max-w-300 px-5 py-10">
      <Link href={base} className="mb-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
        <ChevronLeft size={16} aria-hidden="true" /> {systemById(id)?.name}
      </Link>
      <h1 className="mb-6 font-heading text-3xl font-extrabold text-white">Clases</h1>
      <BookGroups groups={groups} searchLabel="Buscar clases" empty="No hay clases en tus libros." />
    </div>
  );
}
