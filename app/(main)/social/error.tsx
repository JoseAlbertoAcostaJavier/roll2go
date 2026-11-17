"use client";

import RouteError from "@/app/components/ui/RouteError";

export default function SocialError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return <RouteError title="No se ha podido cargar Social" error={error} retry={retry} />;
}
