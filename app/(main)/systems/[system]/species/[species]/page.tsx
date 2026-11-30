import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ChevronLeft, GitBranch, UserPlus } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { entryIdOf, lineagesOf, pickEntryById } from "@/lib/rules/catalog/catalogPages";
import { findBySlug, keptQuery, speciesHref } from "@/lib/rules/catalog/slugs";
import { creatureTypeName } from "@/lib/rules/dnd2024/optionFilters";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { sizeName } from "@/lib/rules/dnd2024/sheet/labels";
import { Dist } from "@/app/components/ui/DistanceUnit";
import type { SpeciesData } from "@/lib/rules/types";
import { portraitSrc } from "@/lib/utils/icons";
import { first } from "@/lib/utils/utils";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import ShareButton from "@/app/components/systems/ShareButton";
import { DetailRow, DetailTabs, type TabDef } from "@/app/components/systems/DetailParts";

type Props = {
  params: Promise<{ system: string; species: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load({ params, searchParams }: Props) {
  const [{ system, species: raw }, sp] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: system });
  const [all, core, keys] = await Promise.all([listFullEntries(books, "species"), coreBookIds(), bookKeysOf(books)]);
  const slug = decodeURIComponent(raw);
  const book = first(sp.book) ?? null;
  // Por su dirección («draconido», «xge-…»); si no, la de antes (id en inglés y `?book=`), que redirige a la nueva
  const match = book ? null : findBySlug(all, slug, keys, core);
  const entry = match?.entry ?? pickEntryById(all, "species", slug, book, core);
  const canonical = entry ? speciesHref(system, entry, keys) : "";
  return { system, sp, books, entry, canonical, redirect: !!entry && !match?.canonical };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { entry } = await load(props);
  return { title: entry ? (entry.nameEs ?? entry.name) : "Especie" };
}

// Detalle de una especie: arriba, su presentación, todos sus rasgos y sus datos de juego; abajo, si los tiene, sus legados
export default async function SpeciesPage(props: Props) {
  const { system, sp, books, entry, canonical, redirect } = await load(props);
  if (!entry) notFound();
  if (redirect) permanentRedirect(`${canonical}${keptQuery(sp)}`);
  const data = entry.data as SpeciesData;
  const name = entry.nameEs ?? entry.name;
  const speciesId = entryIdOf(entry.ref.key);
  const description = entry.descriptionEs || entry.description;
  const blurb = blurbFor("species", entry.name);

  // Los legados son entradas hijas de la especie (del mismo libro)
  const lineages = data.hasLineages
    ? lineagesOf(await listFullEntries(books, "lineage"), entry)
    : [];
  // Los rasgos van arriba; abajo, solo la pestaña de legados (si los tiene)
  const tabs: TabDef[] = lineages.length ? [{ id: "legados", label: "Legados", icon: GitBranch }] : [];
  const portrait = portraitSrc("species", speciesId);
  const base = `/systems/${encodeURIComponent(system)}`;
  const here = canonical;

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <Link href={`${base}/species`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
        <ChevronLeft size={16} aria-hidden="true" /> Especies
      </Link>

      <section className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6" aria-labelledby="species-title">
        <h1 id="species-title" className="mb-5 flex items-center gap-3 font-heading text-2xl font-extrabold text-fg">
          {/* El mismo retrato que el grande, recortado en círculo */}
          <span aria-hidden="true" className="relative size-11 shrink-0 overflow-hidden rounded-full border-2 border-white bg-surface shadow-sm">
            <Image src={portrait} alt="" fill sizes="44px" className="object-cover object-[50%_8%]" />
          </span>
          {name}
        </h1>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            {(blurb?.intro ?? blurb?.card) && <p className="leading-relaxed text-fg">{blurb?.intro ?? blurb?.card}</p>}
            {lineages.length > 0 && (
              <p className="text-sm text-fg">
                <strong>Legados:</strong> al crear tu personaje eliges uno de sus {lineages.length} legados.{" "}
                <a href="#legados" className="font-semibold text-brand-soft hover:underline">Ver legados</a>
              </p>
            )}
            {description ? (
              <div className="border-t border-line pt-4">
                {!entry.descriptionEs && <UntranslatedTag className="mb-2" />}
                <Bbcode source={description} className="text-sm" />
              </div>
            ) : <p className="text-sm text-muted">Sin descripción.</p>}
          </div>
          <div className="space-y-4 lg:border-l lg:border-line lg:pl-6">
            <dl className="space-y-2 text-sm">
              <div><dt className="inline font-semibold text-fg">Origen: </dt><dd className="inline text-brand-soft">{entry.bookName}</dd></div>
              <div><dt className="inline font-semibold text-fg">Tipo de criatura: </dt><dd className="inline">{creatureTypeName(data.creatureType)}</dd></div>
              <div><dt className="inline font-semibold text-fg">Tamaño: </dt><dd className="inline">{data.size.map(sizeName).join(" o ")}</dd></div>
              <div><dt className="inline font-semibold text-fg">Velocidad: </dt><dd className="inline"><Dist>{`${data.speed} pies`}</Dist></dd></div>
              {data.darkvision > 0 && <div><dt className="inline font-semibold text-fg">Visión en la oscuridad: </dt><dd className="inline"><Dist>{`${data.darkvision} pies`}</Dist></dd></div>}
            </dl>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href={`/characters/new?system=${encodeURIComponent(system)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
                <UserPlus size={16} aria-hidden="true" /> Crear personaje {name}
              </Link>
              <ShareButton />
            </div>
            <div className="relative aspect-square max-h-96 overflow-hidden rounded-lg border border-line">
              <Image src={portrait} alt="" fill sizes="(min-width: 1024px) 28rem, 100vw" className="object-cover object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-panel/80 via-transparent to-transparent" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      {lineages.length > 0 && (
        <>
          <DetailTabs tabs={tabs} current="legados" href={here} label="Secciones de la especie" />
          <section id="legados" className="scroll-mt-6 rounded-b-xl border border-t-0 border-line bg-panel p-5 sm:p-6" aria-label="Legados">
            <h2 className="mb-2 font-heading text-lg font-bold text-fg">Legados de {name.toLowerCase()}</h2>
            <p className="mb-4 text-sm text-muted">Al crear tu personaje eliges uno: se suma a los rasgos comunes de la especie.</p>
            <ul className="space-y-2">
              {lineages.map((l) => (
                <DetailRow key={refKey(l.ref)} name={l.nameEs ?? l.name} text={l.descriptionEs || l.description} translated={!!l.descriptionEs} />
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
