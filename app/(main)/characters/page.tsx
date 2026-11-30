import type { Metadata } from "next";
import Link from "next/link";
import { Files, SearchX } from "lucide-react";
import { requireUser } from "@/lib/server/auth/currentUser";
import { listMyCharacters } from "@/lib/server/characters/queries";
import { draftHref, listDrafts } from "@/lib/server/characters/drafts";
import { system as rpgSystems, systemParam } from "@/lib/utils/systems";
import { first } from "@/lib/utils/utils";
import CharacterCard, { type CharacterCardData } from "@/app/components/characters/CharacterCard";
import DraftCard from "@/app/components/characters/DraftCard";
import DraftCarousel from "@/app/components/characters/DraftCarousel";
import NewCharacterDialog from "@/app/components/characters/creator/NewCharacterDialog";
import ListFilters from "@/app/components/ui/ListFilters";
import PageHeader, { PageShell } from "@/app/components/ui/PageHeader";
import { SECTION_ART } from "@/app/components/home/homeImages";

export const metadata: Metadata = { title: "Mis personajes" };

const STATUSES = ["active", "retired", "dead", "npc", "all"] as const;
const SORTS = ["recent", "name"] as const;
const STATUS_TABS: { value: (typeof STATUSES)[number]; label: string }[] = [
  { value: "active", label: "Activos" },
  { value: "retired", label: "Retirados" },
  { value: "dead", label: "Fallecidos" },
  { value: "npc", label: "PNJ" },
  { value: "all", label: "Todos" },
];
// Lo que devuelve como máximo la lista (listMyCharacters)
const LIST_LIMIT = 100;

// Devuelve el valor solo si es uno de los permitidos; si no, el valor por defecto
function pick<T extends string>(value: string | undefined, allowed: readonly T[], fallback: T): T {
  return allowed.find((a) => a === value) ?? fallback;
}

export default async function CharactersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const q = (first(sp.q) ?? "").trim().slice(0, 80);
  const status = pick(first(sp.status), STATUSES, "active");
  const sort = pick(first(sp.sort), SORTS, "recent");
  const system = systemParam(sp.system);

  const user = await requireUser("/characters");
  // Tarjetas con los filtros, campañas en las que se puede crear un personaje y libros del usuario
  const [data, drafts] = await Promise.all([listMyCharacters(user.id, { q, status, sort, system }), listDrafts(user.id, system)]);
  const cards: CharacterCardData[] = data.cards;
  const { counts, dialogCampaigns, books } = data;

  const systems = rpgSystems.map((s) => ({ id: s.id, name: s.name, creator: s.creator }));

  return (
    <>
      <PageHeader
        variant="banner"
        art={SECTION_ART.characters}
        title="Mis personajes"
        description="Tus héroes y villanos, listos para la mesa: consulta su ficha, súbelos de nivel o empieza uno nuevo."
        actions={<NewCharacterDialog systems={systems} campaigns={dialogCampaigns} books={books} defaultOpen={first(sp.nuevo) === "1"} />}
      />
      <PageShell afterBanner>

      <ListFilters
        // Sin caja alrededor: el campo y los chips ya delimitan la zona; una línea la separa de las tarjetas
        className="mb-8 border-b border-line pb-5"
        tabLevels
        base="/characters"
        q={q}
        searchLabel="Buscar personajes"
        placeholder="Buscar nombre, especie, clase o campaña"
        selects={[
          {
            name: "status", label: "Estado", value: status, defaultValue: "active", tabs: true,
            options: STATUS_TABS.map((t) => ({ ...t, count: counts[t.value] })),
          },
          {
            name: "system", label: "Sistema", value: system ?? "", defaultValue: "",
            options: [{ value: "", label: "Todos los sistemas" }, ...systems.map((s) => ({ value: s.id, label: s.name }))],
          },
          {
            name: "sort", label: "Ordenar por", value: sort, defaultValue: "recent",
            options: [
              { value: "recent", label: "Recientes primero" },
              { value: "name", label: "Por nombre" },
            ],
          },
        ]}
      />

      {/* Se anuncia al cambiar los filtros; a la vista solo al buscar */}
      <p role="status" className={q ? "mb-4 text-sm text-muted" : "sr-only"}>
        {cards.length} {cards.length === 1 ? "personaje" : "personajes"}{q ? <> para «<span className="text-fg">{q}</span>»</> : null}
      </p>

      {cards.length === 0 ? (
        counts.all > 0 || q ? (
          <div className="rounded-xl border border-dashed border-line p-12 text-center text-muted">
            <SearchX size={40} className="mx-auto mb-4 text-line" aria-hidden="true" />
            <p className="font-medium">
              {q ? "No se han encontrado personajes con esos filtros." : `No tienes personajes en «${STATUS_TABS.find((t) => t.value === status)?.label}».`}
            </p>
            <Link href={q ? "/characters" : "/characters?status=all"} className="mt-3 inline-block text-sm font-semibold text-brand-soft hover:underline">
              {q ? "Limpiar filtros" : "Ver todos tus personajes"}
            </Link>
          </div>
        ) : (
          <div className="animate-fade-up rounded-xl border border-dashed border-line bg-surface/30 p-12 text-center shadow-sm">
            <Files size={56} className="mx-auto mb-6 text-line" aria-hidden="true" />
            <h2 className="mb-3 font-heading text-2xl font-bold text-fg">Aún no tienes ningún personaje</h2>
            <p className="mx-auto mb-8 max-w-lg text-sm text-muted">
              Crea y gestiona los personajes para tus partidas. Podrás imprimirlos en papel, llevarlos en tu móvil a la mesa o jugar con ellos en partidas online.
            </p>
            <div className="flex justify-center">
              <NewCharacterDialog systems={systems} campaigns={dialogCampaigns} books={books} />
            </div>
          </div>
        )
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((c, i) => (
            <CharacterCard key={c.id} character={c} index={i} />
          ))}
        </div>
      )}

      {cards.length === LIST_LIMIT && counts[status] > LIST_LIMIT && (
        <p className="mt-6 text-center text-sm text-muted">
          Se muestran {LIST_LIMIT} de {counts[status]}. Busca por nombre para encontrar el resto.
        </p>
      )}
      {/* Personajes a medio crear, guardados en la cuenta (no se mezclan con los filtros de estado). Van después de los
          personajes: abrir una ficha es la tarea principal de esta página (auditoría UI/UX 30-11, CHAR-01) */}
      {drafts.length > 0 && !q && (
        <section aria-labelledby="drafts-title" className="mt-12">
          <DraftCarousel
            title={
              <h2 id="drafts-title" className="flex items-center gap-2 font-heading text-lg font-bold text-fg">
                Borradores
                <span className="rounded-full bg-surface px-2 py-0.5 text-xs font-bold text-muted ring-1 ring-line">{drafts.length}</span>
              </h2>
            }
          >
            {drafts.map((d) => <DraftCard key={d.id} draft={{ ...d, href: draftHref(d) }} />)}
          </DraftCarousel>
        </section>
      )}

      </PageShell>
    </>
  );
}
