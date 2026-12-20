import type { Metadata } from "next";
import { Suspense } from "react";
import CatalogHeader from "@/app/components/systems/CatalogHeader";
import MonsterBrowser from "@/app/components/systems/MonsterBrowser";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf } from "@/lib/server/catalog/books";
import { listMonsters, usableBooks } from "@/lib/server/catalog/catalog";
import { monsterRow } from "@/lib/rules/catalog/monsterRows";
import { systemById } from "@/lib/utils/systems";

export const metadata: Metadata = { title: "Bestiario" };

// Criaturas de todos los libros que puede usar el usuario, en una tabla como la de Nivel20
export default async function BestiaryPage({ params }: { params: Promise<{ system: string }> }) {
  const { system: id } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: id });
  const [monsters, keys] = await Promise.all([listMonsters(books), bookKeysOf(books)]);
  const base = `/systems/${encodeURIComponent(id)}`;

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CatalogHeader systemHref={base} systemName={systemById(id)?.name ?? "Sistema"} title="Bestiario" subtitle="Monstruos, bestias y PNJ de tus libros de reglas." />
      {monsters.length === 0
        ? <p className="rounded-xl border border-dashed border-line p-8 text-center text-muted">No hay criaturas en tus libros.</p>
        : <Suspense><MonsterBrowser rows={monsters.map((m) => monsterRow(m, keys))} base={`${base}/bestiary`} /></Suspense>}
    </div>
  );
}
