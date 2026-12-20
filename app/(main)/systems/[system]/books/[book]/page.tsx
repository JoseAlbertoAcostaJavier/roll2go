import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { listBookContents, listBookSummaries, usableBooks } from "@/lib/server/catalog/catalog";
import { BOOK_CONTENTS, BOOK_TYPES, bookEdition, bookSlug, bookType, EDITION_LABEL, sampleNames } from "@/lib/rules/catalog/bookCatalog";
import { entryIdOf } from "@/lib/rules/catalog/catalogPages";
import { classHref, monsterHref, speciesHref, type BookKeys } from "@/lib/rules/catalog/slugs";
import type { EntryOption } from "@/lib/rules/catalog/types";
import type { EntryKind } from "@/lib/rules/types";
import { systemById } from "@/lib/utils/systems";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import BookBadges from "@/app/components/systems/BookBadges";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import ShareButton from "@/app/components/systems/ShareButton";
import Bbcode from "@/app/components/ui/Bbcode";

type Props = { params: Promise<{ system: string; book: string }> };

async function load({ params }: Props) {
  const { system, book: slug } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: system });
  const wanted = decodeURIComponent(slug).toLowerCase();
  const book = (await listBookSummaries(books)).find((b) => bookSlug(b) === wanted) ?? null;
  return { system, book };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { book } = await load(props);
  return { title: book?.name ?? "Libro de reglas" };
}

type Entry = EntryOption & { kind: EntryKind; parent: string | null };

// Dirección del detalle de una entrada, en los tipos que lo tienen; las subclases, por la dirección antigua (redirige)
function hrefOf(system: string, e: Entry, keys: BookKeys): string | null {
  if (e.kind === "species") return speciesHref(system, e, keys);
  if (e.kind === "class") return classHref(system, e, keys);
  if (e.kind === "monster") return monsterHref(system, e, keys);
  if (e.kind === "subclass" && e.parent) {
    return `/systems/${encodeURIComponent(system)}/classes/${encodeURIComponent(entryIdOf(e.parent))}/${encodeURIComponent(entryIdOf(e.ref.key))}?book=${e.ref.book}`;
  }
  return null;
}

// Un libro, como en Nivel20: su tipo y acceso, su presentación y un resumen de lo que trae (cada línea se despliega con la lista)
export default async function BookPage(props: Props) {
  const { system, book } = await load(props);
  if (!book) notFound();
  const [entries, keys, core] = await Promise.all([listBookContents(book.id), bookKeysOf([book.id]), coreBookIds()]);
  const base = `/systems/${encodeURIComponent(system)}`;
  const type = bookType(book, core);
  const edition = bookEdition(book);
  const sections = BOOK_CONTENTS.flatMap(([kind, one, many]) => {
    const list = entries.filter((e) => e.kind === kind)
      .map((e) => ({ e, name: e.nameEs ?? e.name }))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
    const label = list.length === 1 ? one : many;
    return list.length ? [{ kind, label: label[0].toUpperCase() + label.slice(1), list }] : [];
  });

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CompendiumCrumbs trail={[{ href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" }, { label: book.name }]} />
      <article aria-labelledby="book-title" className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">
        <header className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <div>
            <h1 id="book-title" className="inline font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere">{book.name}</h1>{" "}
            <BookBadges book={book} type={type} size={18} />
            <p className="mt-1 text-sm text-muted">{[edition && EDITION_LABEL[edition], book.key].filter(Boolean).join(" · ")}</p>
          </div>
          {type === "basic"
            ? <BasicRulesBadge label size={15} />
            : <span className="text-sm font-semibold text-brand-soft">{BOOK_TYPES[type].label}</span>}
        </header>

        <div className="gap-10 [column-rule:1px_solid_var(--color-line)] lg:columns-2">
          {book.description
            ? <Bbcode source={book.description} className="mb-4 text-sm" />
            : <p className="mb-4 text-sm text-fg/85">{BOOK_TYPES[type].hint}</p>}
          {book.author && (
            <p className="mb-4 text-sm"><span className="font-semibold text-fg">Creado por: </span>
              <Link href={`/users/${book.author.username}`} className="text-brand-soft hover:underline">{book.author.name}</Link>
            </p>
          )}
          {type === "thirdParty" && book.attribution && <p className="mb-4 text-sm"><span className="font-semibold text-fg">Autoría: </span>{book.attribution}</p>}

          <h2 className="mb-1 break-after-avoid font-heading text-lg font-bold text-fg">Contenido</h2>
          {sections.length === 0 ? <p className="text-sm text-muted">Este libro aún no tiene contenido.</p> : (
            <>
              <p className="mb-3 text-sm text-muted">Con este libro tienes acceso a lo siguiente. Despliega cada línea para verlo todo.</p>
              <ul className="space-y-1.5 text-sm">
                {sections.map((s) => (
                  <li key={s.kind} className="break-inside-avoid">
                    <details className="group">
                      <summary className="flex cursor-pointer list-none gap-1.5 rounded-md py-0.5 hover:bg-surface/60 [&::-webkit-details-marker]:hidden">
                        <ChevronDown size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                        <span>
                          <span className="font-semibold text-brand-soft">{s.list.length.toLocaleString("es-ES")} {s.label}:</span>{" "}
                          {sampleNames(s.list.map((x) => x.name))}
                        </span>
                      </summary>
                      <ul className="mb-2 mt-1 gap-x-6 pl-6 sm:columns-2">
                        {s.list.map(({ e, name }) => {
                          const href = hrefOf(system, e, keys);
                          return (
                            <li key={e.ref.key} className="flex break-inside-avoid items-center gap-1.5 py-0.5">
                              {href ? <Link href={href} prefetch={false} className="text-brand-soft hover:underline">{name}</Link> : <span>{name}</span>}
                              {e.srd52 && type !== "basic" && <BasicRulesBadge size={12} />}
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="mt-5 flex justify-center border-t border-line pt-4"><ShareButton /></div>
      </article>
    </div>
  );
}
