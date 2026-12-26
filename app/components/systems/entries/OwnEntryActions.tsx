import Link from "next/link";
import { Pencil } from "lucide-react";
import DeleteEntry from "@/app/components/systems/entries/DeleteEntry";
import { secondaryButtonSm } from "@/app/components/ui/formStyles";
import { entryHref } from "@/lib/rules/catalog/slugs";

/** «Editar» y «Borrar» de un elemento de un libro propio, para su autor. */
export default function OwnEntryActions({ system, bookId, entryId, name }: { system: string; bookId: string; entryId: string; name: string }) {
  return (
    <div className="mb-5 flex flex-wrap items-center gap-3">
      <Link href={`${entryHref(system, bookId, entryId)}/edit`} className={secondaryButtonSm}><Pencil size={14} aria-hidden="true" /> Editar</Link>
      <DeleteEntry bookId={bookId} entryId={entryId} name={name} bookHref={`/systems/${encodeURIComponent(system)}/books/${bookId}`} />
    </div>
  );
}
