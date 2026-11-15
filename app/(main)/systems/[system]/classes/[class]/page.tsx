import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookMarked, ChevronDown, ChevronLeft, ListOrdered, Sparkles, Swords, UserPlus, Zap, type LucideIcon } from "lucide-react";
import { requireUser } from "@/lib/server/auth/currentUser";
import { coreBookIds } from "@/lib/server/catalog/books";
import { getEntries, listFullEntries, listSpells, usableBooks } from "@/lib/server/catalog/catalog";
import { blurbFor } from "@/lib/rules/catalog/blurbs";
import { classIdOf, equipmentOptionText, featureSummary, multiclassText, pickClassEntry } from "@/lib/rules/catalog/catalogPages";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { classOptionGroups, optionsOf } from "@/lib/rules/dnd2024/catalog/classOptions";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { ABILITY_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { spellListOf } from "@/lib/rules/dnd2024/spells/spellcasting";
import { inSpellList } from "@/lib/rules/catalog/spellRows";
import type { ClassData, LevelFeature, Ref, SubclassData } from "@/lib/rules/types";
import { portraitSrc } from "@/lib/utils/icons";
import { first } from "@/lib/utils/utils";
import Bbcode from "@/app/components/ui/Bbcode";
import RoundIcon from "@/app/components/ui/RoundIcon";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import ClassTable from "@/app/components/catalog/ClassTable";
import ShareButton from "@/app/components/systems/ShareButton";
import FeatureLink, { type FeatureInfo } from "@/app/components/systems/FeatureLink";
import ClassSpellBrowser from "@/app/components/systems/ClassSpellBrowser";

type Props = {
  params: Promise<{ system: string; class: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type TabDef = { id: string; label: string; icon: LucideIcon };

async function load({ params, searchParams }: Props) {
  const [{ system, class: rawClass }, sp] = await Promise.all([params, searchParams]);
  // El segmento llega codificado («death%20knight»)
  const classId = decodeURIComponent(rawClass);
  const user = await requireUser(`/systems/${encodeURIComponent(system)}/classes/${encodeURIComponent(classId)}`);
  const books = await usableBooks({ userId: user.id, systemId: system });
  const [classes, core] = await Promise.all([listFullEntries(books, "class"), coreBookIds()]);
  const book = first(sp.book) ?? null;
  const entry = pickClassEntry(classes, classId, book, core);
  return { system, sp, books, entry, core };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { entry } = await load(props);
  return { title: entry ? (entry.nameEs ?? entry.name) : "Clase" };
}

// Un rasgo u opción plegable, como las subclases: cerrado muestra el nombre (con «EN» si no hay texto en español), el libro y el
// nivel; abierto, su descripción
function DetailRow({ name, level, book, text, translated }: { name: string; level: number; book?: string; text: string; translated: boolean }) {
  return (
    <li>
      <details className="group/row overflow-hidden rounded-lg border border-line bg-surface">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-panel/50">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="font-heading font-bold text-white">{name}</span>
            {!translated && <UntranslatedTag />}
            {book && <span className="text-xs text-muted">· {book}</span>}
          </span>
          <span className="flex items-center gap-2 text-sm text-muted">
            Nivel {level}
            <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open/row:rotate-180" />
          </span>
        </summary>
        <div className="border-t border-line px-4 py-3">
          {text ? <Bbcode source={text} className="text-sm" /> : <p className="text-sm text-muted">Sin descripción.</p>}
        </div>
      </details>
    </li>
  );
}

function FeatureRows({ features, byKey }: { features: LevelFeature[]; byKey: Map<string, CatalogEntry> }) {
  return (
    <ul className="space-y-2">
      {features.map((f) => {
        const e = byKey.get(refKey(f.ref));
        return (
          <DetailRow
            key={refKey(f.ref)}
            name={e ? (e.nameEs ?? e.name) : bareName(f.ref.key)}
            level={f.level}
            text={e ? e.descriptionEs || e.description : ""}
            translated={!e || !!e.descriptionEs}
          />
        );
      })}
    </ul>
  );
}


// Detalle de una clase: presentación propia, equipo y datos; pestañas con la tabla, los rasgos, las opciones de la clase
// (Metamagia, Invocaciones…), sus conjuros y las subclases
export default async function ClassPage(props: Props) {
  const { system, sp, books, entry } = await load(props);
  if (!entry) notFound();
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
  const here = `/systems/${encodeURIComponent(system)}/classes/${encodeURIComponent(classId)}?book=${encodeURIComponent(entry.ref.book)}`;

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
    ...ownSubclasses.flatMap((s) => (s.data as SubclassData).features.map((f) => f.ref)),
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
        <h1 id="class-title" className="mb-5 flex items-center gap-3 font-heading text-2xl font-extrabold uppercase tracking-wide text-white">
          <RoundIcon kind="class" id={entry.identifier || classId} label="" size={44} />
          {name}
        </h1>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            {intro && <p className="leading-relaxed text-fg">{intro}</p>}
            {equipment.length > 0 && (
              <div className="border-t border-line pt-4">
                <p className="text-sm"><strong className="text-white">Equipo:</strong> además del que obtengas por tu trasfondo, empiezas con una de estas opciones:</p>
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
              <div><dt className="inline font-semibold text-white">Origen: </dt><dd className="inline text-brand-soft">{entry.bookName}</dd></div>
              <div><dt className="inline font-semibold text-white">Puntos de golpe: </dt><dd className="inline">d{data.hitDie}</dd></div>
              <div><dt className="inline font-semibold text-white">Requisitos para multiclase: </dt><dd className="inline">{multiclassText(data.multiclass.requirements, ABILITY_NAMES)}</dd></div>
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

      <nav aria-label="Secciones de la clase" className="mt-8 flex flex-wrap gap-1 border-b border-line">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`${here}&tab=${t.id}`}
            scroll={false}
            aria-current={t.id === tab ? "page" : undefined}
            className={`-mb-px flex items-center gap-1.5 rounded-t-md border border-b-0 px-4 py-2 text-sm font-semibold transition-colors ${
              t.id === tab ? "border-line border-t-brand-soft bg-panel text-white" : "border-transparent text-muted hover:bg-panel/50 hover:text-white"
            }`}
          >
            <t.icon size={15} aria-hidden="true" />
            {t.label}
          </Link>
        ))}
      </nav>

      <section className="rounded-b-xl border border-t-0 border-line bg-panel" aria-label={tabs.find((t) => t.id === tab)?.label}>
        {tab === "tabla" && (
          <div className="p-5 sm:p-6">
            <h2 className="mb-2 font-heading text-lg font-bold uppercase tracking-wide text-white">Tabla de {name.toLowerCase()}</h2>
            <p className="mb-4 text-sm text-muted">Los rasgos y mejoras que consigues al subir de nivel. Pasa el ratón por un rasgo para ver su resumen o púlsalo para leerlo entero.</p>
            <ClassTable data={data} featureName={nameOf} renderFeature={(r, level) => <FeatureLink feature={featureInfo(r, level)} />} className="text-sm" />
          </div>
        )}

        {tab === "rasgos" && (
          <>
            <h2 className="border-b border-line px-5 py-4 font-heading text-lg font-bold uppercase tracking-wide text-white">Rasgos de clase</h2>
            <div className="p-4 sm:p-5"><FeatureRows features={data.features} byKey={byKey} /></div>
          </>
        )}

        {group && (() => {
          const options = optionsOf(group, optionalFeatures, feats);
          return (
            <>
              <h2 className="border-b border-line px-5 py-4 font-heading text-lg font-bold uppercase tracking-wide text-white">{group.title}</h2>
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
            <h2 className="mb-4 font-heading text-lg font-bold uppercase tracking-wide text-white">{tabs.find((t) => t.id === "conjuros")?.label}</h2>
            {classSpells.length === 0 ? <p className="text-muted">No hay conjuros de esta clase en tus libros.</p> : <ClassSpellBrowser spells={classSpells} query={new URLSearchParams({ book: entry.ref.book, tab: "conjuros" }).toString()} />}
          </div>
        )}

        {tab === "subclases" && (
          <div className="space-y-4 p-5 sm:p-6">
            {ownSubclasses.length === 0 ? <p className="text-muted">No hay subclases de esta clase en tus libros.</p> : (
              <>
                <p className="text-sm text-muted">{data.subclassTitle}: eliges una en el nivel {data.subclassLevel}.</p>
                {ownSubclasses.map((s) => (
                  <details key={refKey(s.ref)} className="group/sub overflow-hidden rounded-lg border border-line bg-surface">
                    <summary className="cursor-pointer list-none px-4 py-3 font-heading text-lg font-bold text-white hover:bg-panel/50">
                      {s.nameEs ?? s.name} <span className="text-sm font-normal text-muted">· {s.bookName}</span>
                    </summary>
                    <div className="border-t border-line p-3"><FeatureRows features={(s.data as SubclassData).features} byKey={byKey} /></div>
                  </details>
                ))}
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
