import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { BookMarked, ChevronLeft, ChevronRight, ListOrdered, Sparkles, Swords, UserPlus, Zap } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { getEntries, listFullEntries, listSpells, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { classIdOf, equipmentOptionText, featureSummary, multiclassText, pickClassEntry } from "@/lib/rules/catalog/catalogPages";
import { classHref, entrySlug, findBySlug, keptQuery, subclassHref } from "@/lib/rules/catalog/slugs";
import { classOptionGroups, optionsOf } from "@/lib/rules/dnd2024/catalog/classOptions";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { spellListOf } from "@/lib/rules/dnd2024/spells/spellcasting";
import { inSpellList } from "@/lib/rules/catalog/spellRows";
import type { ClassData, Ref } from "@/lib/rules/types";
import { portraitSrc } from "@/lib/utils/icons";
import { first } from "@/lib/utils/utils";
import RoundIcon from "@/app/components/ui/RoundIcon";
import ClassTable from "@/app/components/catalog/ClassTable";
import ShareButton from "@/app/components/systems/ShareButton";
import FeatureLink, { type FeatureInfo } from "@/app/components/systems/FeatureLink";
import ClassSpellBrowser from "@/app/components/systems/ClassSpellBrowser";
import { DetailRow, DetailTabs, FeatureRows, type TabDef } from "@/app/components/systems/DetailParts";

type Props = {
  params: Promise<{ system: string; class: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load({ params, searchParams }: Props) {
  const [{ system, class: rawClass }, sp] = await Promise.all([params, searchParams]);
  // El segmento llega codificado (las direcciones de antes llevaban el id en inglés: «death%20knight»)
  const slug = decodeURIComponent(rawClass);
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: system });
  const [classes, core, keys] = await Promise.all([listFullEntries(books, "class"), coreBookIds(), bookKeysOf(books)]);
  const book = first(sp.book) ?? null;
  // Por su dirección («guerrero», «xge-…»); si no, la de antes (id en inglés y `?book=`), que redirige a la nueva
  const match = book ? null : findBySlug(classes, slug, keys, core);
  const entry = match?.entry ?? pickClassEntry(classes, slug, book, core);
  return { system, sp, books, entry, keys, redirect: !!entry && !match?.canonical };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { entry } = await load(props);
  return { title: entry ? (entry.nameEs ?? entry.name) : "Clase" };
}

// Detalle de una clase: presentación propia, equipo y datos; pestañas con la tabla, los rasgos, las opciones de la clase
// (Metamagia, Invocaciones…), sus conjuros y las subclases
export default async function ClassPage(props: Props) {
  const { system, sp, books, entry, keys, redirect } = await load(props);
  if (!entry) notFound();
  const here = classHref(system, entry, keys);
  if (redirect) permanentRedirect(`${here}${keptQuery(sp)}`);
  const data = entry.data as ClassData;
  const name = entry.nameEs ?? entry.name;
  const classId = classIdOf(entry.ref.key);
  const groups = classOptionGroups(data);
  const tabs: TabDef[] = [
    { id: "tabla", label: "Tabla de clase", icon: ListOrdered },
    { id: "rasgos", label: "Rasgos de clase", icon: Zap },
    ...groups.map((g) => ({ id: g.id, label: g.title, icon: Sparkles })),
    ...(data.spellcasting ? [{ id: "conjuros", label: data.spellcasting.mode === "spellbook" ? "Libro de conjuros" : "Conjuros", icon: BookMarked }] : []),
    { id: "subclases", label: `Subclase de ${name.toLowerCase()}`, icon: Swords },
  ];
  const tab = tabs.find((t) => t.id === first(sp.tab))?.id ?? "tabla";
  const group = groups.find((g) => g.id === tab);

  // Solo se carga lo de la pestaña abierta; los rasgos y el equipo se nombran con una sola consulta
  const [subclasses, optionalFeatures, feats, spells] = await Promise.all([
    tab === "subclases" ? listFullEntries(books, "subclass") : Promise.resolve([]),
    group?.featureTypes.length ? listFullEntries(books, "optionalFeature") : Promise.resolve([]),
    group?.featCodes.length ? listFullEntries(books, "feat") : Promise.resolve([]),
    tab === "conjuros" ? listSpells(books) : Promise.resolve([]),
  ]);
  const ownSubclasses = subclasses.filter((s) => s.parent?.key === entry.ref.key && s.parent.book === entry.ref.book);
  const refs: Ref[] = [
    ...data.features.map((f) => f.ref),
    ...Object.values(data.equipment ?? {}).flat().flatMap((p) => (p.ref ? [p.ref] : [])),
  ];
  const byKey = new Map((await getEntries(refs)).map((e) => [refKey(e.ref), e]));
  const nameOf = (r: Ref) => {
    const e = byKey.get(refKey(r));
    return e ? (e.nameEs ?? e.name) : bareName(r.key);
  };
  const featureInfo = (r: Ref, level: number): FeatureInfo => {
    const e = byKey.get(refKey(r));
    const description = e ? e.descriptionEs || e.description : "";
    return { name: nameOf(r), level, summary: featureSummary(description), description, translated: !e || !!e.descriptionEs };
  };
  const equipment = Object.entries(data.equipment ?? {});
  const intro = blurbFor("class", entry.name)?.intro;
  const spellList = spellListOf(entry.ref, entry.identifier || undefined);
  const classSpells = spells.filter((s) => inSpellList(s.data.classes, spellList));

  return (
    <div className="mx-auto max-w-300 px-5 py-10">
      <Link href={`/systems/${encodeURIComponent(system)}/classes`} className="mb-4 inline-flex items-center gap-1 text-sm font-semibold text-brand-soft hover:underline">
        <ChevronLeft size={16} aria-hidden="true" /> Clases
      </Link>

      <section className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6" aria-labelledby="class-title">
        <h1 id="class-title" className="mb-5 flex items-center gap-3 font-heading text-2xl font-extrabold text-fg">
          <RoundIcon kind="class" id={entry.identifier || classId} label="" size={44} />
          {name}
        </h1>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            {intro && <p className="leading-relaxed text-fg">{intro}</p>}
            {equipment.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="text-sm"><strong className="text-fg">Equipo:</strong> además del que obtengas por tu trasfondo, empiezas con una de estas opciones:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-fg">
                  {equipment.map(([letter, packs]) => (
                    <li key={letter}>({letter.toLowerCase()}) {equipmentOptionText(packs, nameOf)}.</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          <div className="space-y-4 lg:border-l lg:border-line lg:pl-6">
            <dl className="space-y-2 text-sm">
              <div><dt className="inline font-semibold text-fg">Origen: </dt><dd className="inline text-brand-soft">{entry.bookName}</dd></div>
              <div><dt className="inline font-semibold text-fg">Puntos de golpe: </dt><dd className="inline">d{data.hitDie}</dd></div>
              <div><dt className="inline font-semibold text-fg">Requisitos para multiclase: </dt><dd className="inline">{multiclassText(data.multiclass.requirements, ABILITY_NAMES)}</dd></div>
            </dl>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href={`/characters/new?system=${encodeURIComponent(system)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
                <UserPlus size={16} aria-hidden="true" /> Crear personaje {name}
              </Link>
              <ShareButton />
            </div>
            <div className="relative aspect-square max-h-96 overflow-hidden rounded-lg border border-line">
              <Image src={portraitSrc("class", entry.identifier || classId)} alt="" fill sizes="(min-width: 1024px) 28rem, 100vw" className="object-cover object-top" />
              <div className="absolute inset-0 bg-gradient-to-t from-panel/80 via-transparent to-transparent" aria-hidden="true" />
            </div>
          </div>
        </div>
      </section>

      <DetailTabs tabs={tabs} current={tab} href={here} label="Secciones de la clase" />

      <section className="rounded-b-xl border border-t-0 border-line bg-panel" aria-label={tabs.find((t) => t.id === tab)?.label}>
        {tab === "tabla" && (
          <div className="p-5 sm:p-6">
            <h2 className="mb-2 font-heading text-lg font-bold text-fg">Tabla de {name.toLowerCase()}</h2>
            <p className="mb-4 text-sm text-muted">Los rasgos y mejoras que consigues al subir de nivel. Pasa el ratón por un rasgo para ver su resumen o púlsalo para leerlo entero.</p>
            <ClassTable data={data} featureName={nameOf} renderFeature={(r, level) => <FeatureLink feature={featureInfo(r, level)} />} className="text-sm" />
          </div>
        )}

        {tab === "rasgos" && (
          <>
            <h2 className="border-b border-line px-5 py-4 font-heading text-lg font-bold text-fg">Rasgos de clase</h2>
            <div className="p-4 sm:p-5"><FeatureRows features={data.features} byKey={byKey} /></div>
          </>
        )}

        {group && (() => {
          const options = optionsOf(group, optionalFeatures, feats);
          return (
            <>
              <h2 className="border-b border-line px-5 py-4 font-heading text-lg font-bold text-fg">{group.title}</h2>
              {options.length === 0 ? <p className="p-5 text-muted">No hay opciones de este tipo en tus libros.</p> : (
                <ul className="space-y-2 p-4 sm:p-5">
                  {options.map((o) => (
                    <DetailRow
                      key={refKey(o.entry.ref)}
                      name={o.entry.nameEs ?? o.entry.name}
                      level={o.level}
                      book={o.entry.bookName}
                      text={o.entry.descriptionEs || o.entry.description}
                      translated={!!o.entry.descriptionEs}
                    />
                  ))}
                </ul>
              )}
            </>
          );
        })()}

        {tab === "conjuros" && (
          <div className="p-5 sm:p-6">
            <h2 className="mb-4 font-heading text-lg font-bold text-fg">{tabs.find((t) => t.id === "conjuros")?.label}</h2>
            {classSpells.length === 0 ? <p className="text-muted">No hay conjuros de esta clase en tus libros.</p> : <ClassSpellBrowser spells={classSpells} query="tab=conjuros" />}
          </div>
        )}

        {tab === "subclases" && (
          <div className="space-y-4 p-5 sm:p-6">
            {ownSubclasses.length === 0 ? <p className="text-muted">No hay subclases de esta clase en tus libros.</p> : (
              <>
                <p className="text-sm text-muted">{data.subclassTitle}: eliges una en el nivel {data.subclassLevel}.</p>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {ownSubclasses.map((s) => (
                    <li key={refKey(s.ref)}>
                      <Link
                        href={subclassHref(system, entrySlug(entry, keys), s, keys)}
                        className="group/sub flex items-center gap-3 rounded-lg border border-line bg-surface px-4 py-3 transition-colors hover:border-brand/45 hover:bg-panel/50"
                      >
                        <RoundIcon kind="class" id={entry.identifier || classId} label="" size={36} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-heading text-lg font-bold text-fg">{s.nameEs ?? s.name}</span>
                          <span className="block text-xs text-muted">{s.bookName}</span>
                        </span>
                        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-muted transition-transform group-hover/sub:translate-x-0.5 group-hover/sub:text-fg" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
