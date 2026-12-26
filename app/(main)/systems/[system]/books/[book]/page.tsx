import { cache, Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronDown, FileDown, Pencil, Plus } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { loadBook } from "@/lib/server/books/bookAccess";
import { IMPORT_SYSTEM } from "@/lib/server/books/importLinks";
import type { BookImport } from "@/lib/server/books/bookImport";
import { listCollection } from "@/lib/server/books/collection";
import { isValidId } from "@/lib/server/ids";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { listBookContents, listBookSummaries, usableBooks, type BookContent } from "@/lib/server/catalog/catalog";
import { BOOK_CONTENTS, BOOK_TYPES, bookEdition, bookSlug, bookType, EDITION_LABEL, sampleNames } from "@/lib/rules/catalog/bookCatalog";
import { entryIdOf } from "@/lib/rules/catalog/catalogPages";
import { classHref, entryHref, monsterHref, speciesHref, type BookKeys } from "@/lib/rules/catalog/slugs";
import { FORM_KINDS, isFormKind, type FormKind } from "@/lib/rules/entries/form";
import { KIND_LABELS } from "@/lib/rules/entries/labels";
import { hasBookEdition } from "@/lib/shared/bookAccess";
import { systemById } from "@/lib/utils/systems";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import BookBadges from "@/app/components/systems/BookBadges";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import DeleteBook from "@/app/components/systems/DeleteBook";
import ShareButton from "@/app/components/systems/ShareButton";
import Bbcode from "@/app/components/ui/Bbcode";
import ConfirmAction from "@/app/components/ui/ConfirmAction";
import { badge, secondaryButtonSm } from "@/app/components/ui/formStyles";

type Props = { params: Promise<{ system: string; book: string }> };

// Un libro casero va por su id y se ve según su acceso (loadBook); uno oficial, por su sigla. `usable`: si el usuario puede
// usarlo en sus personajes y, por tanto, abrir las páginas de sus elementos
const load = cache(async (system: string, slug: string) => {
  const user = await getCurrentUser();
  const usable = await usableBooks({ userId: user?.id ?? null, systemId: system });
  const wanted = decodeURIComponent(slug).toLowerCase();
  const own = isValidId(wanted) ? await loadBook(wanted, user?.id ?? null) : null;
  if (own?.book.owner) {
    const [book] = own.book.systemId === system ? await listBookSummaries([wanted]) : [];
    // El resumen solo trae el principio de la presentación
    return { book: book ? { ...book, description: own.book.description ?? "" } : null, canEdit: own.canEdit, usable: usable.includes(wanted), imports: (own.book.imports ?? []) as BookImport[] };
  }
  const summary = (await listBookSummaries(usable)).find((b) => bookSlug(b) === wanted);
  const book = summary ? { ...summary, description: (await loadBook(summary.id, user?.id ?? null))?.book.description ?? "" } : null;
  return { book, canEdit: false, usable: true, imports: [] as BookImport[] };
});

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { system, book: slug } = await props.params;
  const { book } = await load(system, slug);
  // Los caseros que no son públicos no van a los buscadores, aunque alguien publique su enlace
  const hidden = !!book?.author && book.visibility !== "public";
  return { title: book?.name ?? "Libro de reglas", ...(hidden ? { robots: { index: false } } : {}) };
}

// Dirección del detalle de una entrada, en los tipos que lo tienen; las subclases, por la dirección antigua (redirige)
function hrefOf(system: string, e: BookContent, keys: BookKeys, own: boolean): string | null {
  if (e.kind === "species") return speciesHref(system, e, keys);
  if (e.kind === "class") return classHref(system, e, keys);
  if (e.kind === "monster") return monsterHref(system, e, keys);
  if (e.kind === "subclass" && e.parent) {
    return `/systems/${encodeURIComponent(system)}/classes/${encodeURIComponent(entryIdOf(e.parent))}/${encodeURIComponent(entryIdOf(e.ref.key))}?book=${e.ref.book}`;
  }
  return own && isFormKind(e.kind) ? entryHref(system, e.ref.book, e.id) : null;
}

const addLink = "inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-soft hover:underline";

// «Hay una versión nueva» en un libro importado de la colección de 5etools, para su autor. Solo avisa: actualizar lo decide él.
async function NewVersion({ imports, href }: { imports: BookImport[]; /** Dirección de la importación en este libro. */ href: string }) {
  const { items } = await listCollection();
  const found = imports.find((i) => i.updatedAt && (items.find((x) => x.path === i.path)?.updatedAt ?? 0) > i.updatedAt);
  if (!found?.path) return null;
  return (
    <p className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-md border border-line-strong bg-surface px-3 py-2 text-sm">
      <span>Hay una versión nueva de «{found.name}».</span>
      <Link href={`${href}&path=${encodeURIComponent(found.path)}`} className="font-semibold text-brand-soft hover:underline">Revisar cambios</Link>
    </p>
  );
}

// Un libro, como en Nivel20: su tipo y acceso, su presentación y un resumen de lo que trae (cada línea se despliega con la lista)
export default async function BookPage(props: Props) {
  const { system, book: slug } = await props.params;
  const { book, canEdit, usable, imports } = await load(system, slug);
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

  // Lo que su autor puede escribir a mano: en la línea de cada tipo que ya trae y, para los demás, un botón
  const canAdd = canEdit && !book.archived && hasBookEdition(system);
  const addHref = (kind: FormKind) => `${base}/books/${book.id}/add/${kind}`;
  const missing = canAdd ? FORM_KINDS.filter((k) => !sections.some((s) => s.kind === k)) : [];

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CompendiumCrumbs trail={[{ href: base, label: systemById(system)?.name ?? system }, { href: `${base}/books`, label: "Libros de reglas" }, { label: book.name }]} />
      <article aria-labelledby="book-title" className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">
        <header className="mb-5 flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          {book.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={book.imageUrl} alt="" className="size-24 shrink-0 rounded-lg border border-line-strong object-cover sm:size-28" />
          )}
          <div className="min-w-0 grow basis-full sm:basis-0">
            <h1 id="book-title" className="inline font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere">{book.name}</h1>{" "}
            <BookBadges book={book} type={type} size={18} />
            <p className="mt-1 text-sm text-muted">{[edition && EDITION_LABEL[edition], book.key].filter(Boolean).join(" · ")}</p>
            {book.archived && <p className="mt-2 text-sm text-muted"><span className={badge}>Archivado</span> No se ofrece a nadie; lo siguen usando los personajes que ya lo tenían.</p>}
          </div>
          {type === "basic"
            ? <BasicRulesBadge label size={15} />
            : <span className="text-sm font-semibold text-brand-soft">{BOOK_TYPES[type].label}</span>}
        </header>
        {canEdit && (
          <div className="mb-5 flex flex-wrap items-center gap-3">
            <Link href={`${base}/books/${book.id}/edit`} className={secondaryButtonSm}><Pencil size={14} aria-hidden="true" /> Editar</Link>
            {system === IMPORT_SYSTEM && !book.archived && <Link href={`${base}/books/import?book=${book.id}`} className={secondaryButtonSm}><FileDown size={14} aria-hidden="true" /> Importar</Link>}
            {book.archived
              ? <ConfirmAction url={`/api/books/${book.id}/restore`} method="POST" label="Recuperar" question="¿Volver a ofrecerlo?" confirmLabel="Sí, recuperar" />
              : <DeleteBook bookId={book.id} name={book.name} listHref={`${base}/books`} />}
          </div>
        )}

        {canEdit && !book.archived && imports.some((i) => i.path && i.updatedAt) && (
          <Suspense><NewVersion imports={imports} href={`${base}/books/import?book=${book.id}`} /></Suspense>
        )}

        <div className="gap-10 [column-rule:1px_solid_var(--color-line)] lg:columns-2">
          {book.description
            ? <Bbcode source={book.description} className="mb-4 text-sm" />
            : <p className="mb-4 text-sm text-fg/85">{BOOK_TYPES[type].hint}</p>}
          {book.author && (
            <p className="mb-4 text-sm"><span className="font-semibold text-fg">Creado por: </span>
              <Link href={`/users/${book.author.username}`} className="text-brand-soft hover:underline">{book.author.name}</Link>
            </p>
          )}
          {imports.map((i) => (
            <div key={i.source} className="mb-4 text-sm">
              <p className="wrap-anywhere"><span className="font-semibold text-fg">Importado de: </span>
                {i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer nofollow" className="text-brand-soft hover:underline">{i.name}</a> : i.name}
                {i.authors.length > 0 && `, de ${i.authors.join(", ")}`}
              </p>
              {canEdit && !i.complete && <p className="mt-1 text-brand-soft">La importación no terminó: vuelve a importar el mismo archivo.</p>}
            </div>
          ))}
          {type === "thirdParty" && book.attribution && <p className="mb-4 text-sm"><span className="font-semibold text-fg">Autoría: </span>{book.attribution}</p>}

          <h2 className="mb-1 break-after-avoid font-heading text-lg font-bold text-fg">Contenido</h2>
          {missing.length > 0 && (
            <div className="mb-3 flex break-inside-avoid flex-wrap gap-2">
              {missing.map((k) => <Link key={k} href={addHref(k)} className={secondaryButtonSm}><Plus size={14} aria-hidden="true" /> {KIND_LABELS[k].add}</Link>)}
            </div>
          )}
          {sections.length === 0 ? <p className="text-sm text-muted">Este libro aún no tiene contenido.</p> : (
            <>
              <p className="mb-3 text-sm text-muted">{usable ? "Con este libro tienes acceso a lo siguiente." : "Esto es lo que trae el libro."} Despliega cada línea para verlo todo.</p>
              <ul className="space-y-1.5 text-sm">
                {sections.map((s) => (
                  <li key={s.kind} className="flex break-inside-avoid items-start gap-3">
                    <details className="group min-w-0 flex-1">
                      <summary className="flex cursor-pointer list-none gap-1.5 rounded-md py-0.5 hover:bg-surface/60 [&::-webkit-details-marker]:hidden">
                        <ChevronDown size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-muted transition-transform group-open:rotate-180" />
                        <span>
                          <span className="font-semibold text-brand-soft">{s.list.length.toLocaleString("es-ES")} {s.label}:</span>{" "}
                          {sampleNames(s.list.map((x) => x.name))}
                        </span>
                      </summary>
                      <ul className="mb-2 mt-1 gap-x-6 pl-6 sm:columns-2">
                        {s.list.map(({ e, name }) => {
                          // En uno archivado su autor solo abre lo que tiene página dentro del libro: las demás leen los que se ofrecen
                          const href = usable ? hrefOf(system, e, keys, !!book.author)
                            : canEdit && isFormKind(e.kind) && e.kind !== "monster" ? entryHref(system, e.ref.book, e.id) : null;
                          return (
                            <li key={e.ref.key} className="flex break-inside-avoid items-center gap-1.5 py-0.5">
                              {href ? <Link href={href} prefetch={false} className="text-brand-soft hover:underline">{name}</Link> : <span>{name}</span>}
                              {e.srd52 && type !== "basic" && <BasicRulesBadge size={12} />}
                            </li>
                          );
                        })}
                      </ul>
                    </details>
                    {canAdd && isFormKind(s.kind) && (
                      <Link href={addHref(s.kind)} aria-label={KIND_LABELS[s.kind].add} className={`${addLink} py-0.5`}><Plus size={14} aria-hidden="true" /> Añadir</Link>
                    )}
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
