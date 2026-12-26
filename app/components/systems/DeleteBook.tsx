"use client";

import { useRouter } from "next/navigation";
import DeleteWithUsage from "@/app/components/systems/DeleteWithUsage";

/* Borrar un libro propio. Si lo usa algún personaje, o depende de él otro libro, se archiva en vez de borrarse. */
export default function DeleteBook({ bookId, name, listHref }: { bookId: string; name: string; listHref: string }) {
  const router = useRouter();
  return (
    <DeleteWithUsage<{ archived: boolean }>
      url={`/api/books/${bookId}`} keepQuery="?archive=1" name={name}
      titles={{ remove: "¿Borrar el libro?", keep: "¿Archivar el libro?" }}
      unused="Se borrará con todo su contenido y no se puede deshacer."
      kept="se archivará: dejará de ofrecerse y de compartirse en tus campañas, y lo que lo usa seguirá funcionando. Podrás recuperarlo."
      keepLabel="Archivar"
      onDone={({ archived }) => {
        if (!archived) router.push(listHref);
        router.refresh();
      }}
    />
  );
}
