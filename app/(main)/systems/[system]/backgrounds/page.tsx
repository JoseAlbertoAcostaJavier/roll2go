import type { Metadata } from "next";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { getEntries, listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { backgroundRow, sortBackgroundRows } from "@/lib/rules/catalog/backgroundRows";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { BackgroundData, Ref } from "@/lib/rules/types";
import { systemById } from "@/lib/utils/systems";
import BackgroundBrowser from "@/app/components/systems/BackgroundBrowser";

export const metadata: Metadata = { title: "Trasfondos" };

// Trasfondos de todos los libros que puede usar el usuario (los básicos y los que ha añadido), con los filtros del creador
export default async function BackgroundsPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const entries = await listFullEntries(books, "background");

  // Nombres (en español si los hay) de las dotes y los objetos del equipo, en una sola consulta
  const refs: Ref[] = entries.flatMap((e) => {
    const d = e.data as BackgroundData;
    return [...(d.feat ? [d.feat] : []), ...Object.values(d.equipment ?? {}).flat().flatMap((p) => (p.ref ? [p.ref] : []))];
  });
  const byKey = new Map((await getEntries(refs)).map((e) => [refKey(e.ref), e]));
  const nameOf = (r: Ref) => {
    const e = byKey.get(refKey(r));
    return e ? (e.nameEs ?? e.name) : bareName(r.key);
  };
  const rows = sortBackgroundRows(entries.map((e) => backgroundRow(e, nameOf)));

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={`/systems/${encodeURIComponent(id)}`} systemName={systemById(id)?.name ?? "Sistema"} title="Trasfondos" subtitle="Los de tus libros de reglas: busca por nombre o filtra por libro, habilidades, características que mejoran y dote de origen." />
      <BackgroundBrowser rows={rows} />
    </div>
  );
}
