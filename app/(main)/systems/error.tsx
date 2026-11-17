"use client";

import RouteError from "@/app/components/ui/RouteError";

export default function SystemsError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteError title="No se ha podido cargar el catálogo" error={error} retry={retry} />;
}
