"use client";

import { useRouter } from "next/navigation";
import DeleteWithUsage from "@/app/components/systems/DeleteWithUsage";

/* Borrar un elemento de un libro propio. Si lo usa algún personaje deja de ofrecerse, y esas fichas lo siguen leyendo. */
export default function DeleteEntry({ bookId, entryId, name, bookHref }: { bookId: string; entryId: string; name: string; bookHref: string }) {
  const router = useRouter();
  return (
    <DeleteWithUsage
      url={`/api/books/${bookId}/entries/${entryId}`} name={name}
      titles={{ remove: "¿Borrarlo del libro?", keep: "¿Quitarlo del libro?" }}
      unused="Se borrará del libro y no se puede deshacer."
      kept="se quitará del libro y dejará de ofrecerse, pero lo que lo usa seguirá funcionando. No podrás volver a editarlo."
      keepLabel="Quitar del libro"
      usedBy="Lo usa otro elemento de este libro o de otro"
      onDone={() => {
        router.push(bookHref);
        router.refresh();
      }}
    />
  );
}
