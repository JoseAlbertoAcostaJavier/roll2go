"use client";

import RouteError from "@/app/components/ui/RouteError";

export default function CharactersError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteError title="No se han podido cargar tus personajes" error={error} retry={retry} />;
}
