import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { systemById, systemPageKind } from "@/lib/utils/systems";
import InDevelopment from "@/app/components/systems/InDevelopment";

// Sección de un sistema: pública (el catálogo de reglas se consulta sin cuenta; crear personajes o campañas sí la pide).
// Un id desconocido es 404 y un sistema aún no disponible muestra «en desarrollo» en cualquiera de sus páginas
export default async function SystemLayout({ children, params }: { children: ReactNode; params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const kind = systemPageKind(id);
  if (kind === "missing") notFound();
  if (kind === "inDevelopment") return <InDevelopment system={systemById(id)!} />;
  return <>{children}</>;
}
