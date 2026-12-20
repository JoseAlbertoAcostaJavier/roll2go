import type { Metadata } from "next";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import StatusBrowser from "@/app/components/systems/StatusBrowser";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { coreBookIds } from "@/lib/server/catalog/books";
import { getEntries, listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { statusRows } from "@/lib/rules/catalog/statusRows";
import { STATUS_EFFECTS } from "@/lib/rules/dnd2024/catalog/statusEffects";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Estados" };

// Estados y enfermedades de los libros que puede usar el usuario, y los efectos de rasgos y conjuros del Manual del Jugador
export default async function ConditionsPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const [books, core] = await Promise.all([usableBooks({ userId: user?.id ?? null, systemId: id }), coreBookIds()]);
  const refs = core.filter((b) => books.includes(b)).flatMap((book) => STATUS_EFFECTS.map((s) => ({ book, key: s.key })));
  const [conditions, sources] = await Promise.all([listFullEntries(books, "condition"), getEntries(refs)]);

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={`/systems/${encodeURIComponent(id)}`} systemName={systemById(id)?.name ?? "Sistema"} title="Estados" subtitle="Lo que puede afectar a un personaje: estados, enfermedades y efectos de rasgos y conjuros. Pulsa uno para leer la regla completa." />
      <StatusBrowser rows={statusRows(conditions, sources)} />
    </div>
  );
}
