"use client";

import RouteError from "@/app/components/ui/RouteError";

export default function CharacterSheetError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteError title="No se ha podido cargar la ficha" error={error} retry={retry} />;
}
