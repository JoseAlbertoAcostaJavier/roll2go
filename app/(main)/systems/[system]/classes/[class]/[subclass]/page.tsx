import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ListOrdered, UserPlus, Zap } from "lucide-react";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { getEntries, listFullEntries, usableBooks } from "@/lib/server/catalog/catalog";
import { classIdOf, featureSummary, pickSubclassEntry, splitSubclassIntro } from "@/lib/rules/catalog/catalogPages";
import { classHref as classHrefOf, entrySlug, findBySlug, keptQuery, slugify, subclassHref } from "@/lib/rules/catalog/slugs";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { ClassData, Ref, SubclassData } from "@/lib/rules/types";
import { first } from "@/lib/utils/utils";
import { classEmblemSrc, portraitSrc } from "@/lib/utils/icons";
import Image from "next/image";
import { systemById } from "@/lib/utils/systems";
import ScrollFade from "@/app/components/ui/ScrollFade";
import DetailHero, { DetailPortrait, DetailThumb } from "@/app/components/systems/DetailHero";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import ShareButton from "@/app/components/systems/ShareButton";
import FeatureLink, { type FeatureInfo } from "@/app/components/systems/FeatureLink";
import { DetailTabs, FeatureRows, type TabDef } from "@/app/components/systems/DetailParts";

type Props = {
  params: Promise<{ system: string; class: string; subclass: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const MAX_LEVEL = 20;

async function load({ params, searchParams }: Props) {
  const [{ system, class: rawClass, subclass: rawSub }, sp] = await Promise.all([params, searchParams]);
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: system });
  const [subclasses, classes, core, keys] = await Promise.all([
    listFullEntries(books, "subclass"), listFullEntries(books, "class"), coreBookIds(), bookKeysOf(books),
  ]);
  const classSlug = decodeURIComponent(rawClass);
  const subSlug = decodeURIComponent(rawSub);
  const book = first(sp.book) ?? null;
  // Por su dirección («guerrero/campeon»): la clase y, entre las subclases de su id, la pedida. Si no, la de antes (ids en
  // inglés y `?book=`), que redirige a la nueva
  const cls = book ? null : findBySlug(classes, classSlug, keys, core);
  const own = cls ? subclasses.filter((s) => !!s.parent && classIdOf(s.parent.key) === classIdOf(cls.entry.ref.key)) : [];
  const entry = (cls && findBySlug(own, subSlug, keys, core)?.entry) || pickSubclassEntry(subclasses, classSlug, subSlug, book, core);
  // La clase madre: la de su clave (y libro, si lo guarda)
  const parent = entry?.parent ? classes.find((c) => c.ref.key === entry.parent!.key && (!entry.parent!.book || c.ref.book === entry.parent!.book)) ?? null : null;
  const classId = entry?.parent ? classIdOf(entry.parent.key) : classSlug;
  const classPart = parent ? entrySlug(parent, keys) : slugify(classId);
  const canonical = entry ? subclassHref(system, classPart, entry, keys) : "";
  const requested = `/systems/${encodeURIComponent(system)}/classes/${classSlug}/${subSlug}`.toLowerCase();
  return { system, sp, classId, entry, parent, keys, canonical, redirect: !!entry && (!!book || canonical !== requested) };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { entry } = await load(props);
  return { title: entry ? (entry.nameEs ?? entry.name) : "Subclase" };
}

// Detalle de una subclase: su presentación, de qué clase es y en qué nivel se elige; pestañas con la tabla de los niveles
// en que da rasgos (y conjuros, si los tiene) y los rasgos completos
export default async function SubclassPage(props: Props) {
  const { system, sp, classId, entry, parent, keys, canonical, redirect } = await load(props);
  if (!entry) notFound();
  if (redirect) permanentRedirect(`${canonical}${keptQuery(sp)}`);
  const data = entry.data as SubclassData;
  const name = entry.nameEs ?? entry.name;
  const parentData = parent?.data as ClassData | undefined;
  const parentName = parent ? (parent.nameEs ?? parent.name) : classId;
  const classIcon = parent?.identifier || classId;
  const tabs: TabDef[] = [
    { id: "tabla", label: "Tabla de clase", icon: ListOrdered },
    { id: "rasgos", label: "Rasgos de clase", icon: Zap },
  ];
  const tab = tabs.find((t) => t.id === first(sp.tab))?.id ?? "tabla";
  const base = `/systems/${encodeURIComponent(system)}`;
  const classHref = parent ? classHrefOf(system, parent, keys) : `${base}/classes/${slugify(classId)}`;
  const here = canonical;

  const refs: Ref[] = [...data.features.map((f) => f.ref), ...data.spells.map((s) => s.ref)];
  const byKey = new Map((await getEntries(refs)).map((e) => [refKey(e.ref), e]));
  const nameOf = (r: Ref) => {
    const e = byKey.get(refKey(r));
    return e ? (e.nameEs ?? e.name) : bareName(r.key);
  };
  const featureInfo = (r: Ref, level: number): FeatureInfo => {
    const e = byKey.get(refKey(r));
    const text = e ? e.descriptionEs || e.description : "";
    return { name: nameOf(r), level, summary: featureSummary(text), description: text, translated: !e || !!e.descriptionEs };
  };
  const firstLevel = parentData?.subclassLevel ?? Math.min(...data.features.map((f) => f.level), MAX_LEVEL);
  const levels = Array.from({ length: MAX_LEVEL - firstLevel + 1 }, (_, i) => firstLevel + i);
  const hasSpells = data.spells.length > 0;
  // La presentación suele estar en un primer rasgo que se llama como la subclase: hace de descripción y no se repite abajo
  const { intro: introFeature, rest: features } = splitSubclassIntro(
    data.features, (f) => { const e = byKey.get(refKey(f.ref)); return e ? [e.name, e.nameEs] : []; }, [entry.name, name],
  );
  const intro = introFeature ? byKey.get(refKey(introFeature.ref)) : undefined;
  const description = entry.descriptionEs || entry.description || (intro ? intro.descriptionEs || intro.description : "");
  const translated = entry.descriptionEs || (!entry.description && intro?.descriptionEs);

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <DetailHero
        icon={<DetailThumb src={portraitSrc("class", classIcon)} emblem={classEmblemSrc(classIcon)} />}
        title={name}
        titleId="subclass-title"
        basic={entry.srd52}
        eyebrow={`${parentData?.subclassTitle ?? "Subclase"} de ${parentName}`}
        trail={[
          { href: `/systems/${encodeURIComponent(system)}`, label: systemById(system)?.name ?? system },
          { href: `/systems/${encodeURIComponent(system)}/classes`, label: "Clases" },
          { href: classHref, label: parentName },
          { label: name },
        ]}
      />

      <section className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6" aria-labelledby="subclass-title">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            {description ? (
              <>
                {!translated && <UntranslatedTag className="mb-2" />}
                <Bbcode source={description} className="text-sm leading-relaxed" />
              </>
            ) : <p className="text-sm text-muted">Sin descripción.</p>}
          </div>
          <div className="space-y-4 lg:border-l lg:border-line lg:pl-6">
            <dl className="space-y-2 text-sm">
              <div><dt className="inline font-semibold text-fg">Origen: </dt><dd className="inline text-brand-soft">{entry.bookName}</dd></div>
              <div>
                <dt className="inline font-semibold text-fg">{parentData?.subclassTitle ?? "Subclase"} de: </dt>
                <dd className="inline"><Link href={classHref} className="font-semibold text-brand-soft hover:underline">{parentName}</Link></dd>
              </div>
              <div><dt className="inline font-semibold text-fg">Se elige en el nivel: </dt><dd className="inline">{firstLevel}</dd></div>
            </dl>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <Link href={`/characters/new?system=${encodeURIComponent(system)}`} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-soft hover:underline">
                <UserPlus size={16} aria-hidden="true" /> Crear personaje {parentName}
              </Link>
              <ShareButton />
            </div>
            <DetailPortrait compact>
              <Image src={portraitSrc("class", classIcon)} alt="" fill sizes="(min-width: 1024px) 24rem, 100vw" className="object-cover object-top" />
            </DetailPortrait>
          </div>
        </div>
      </section>

      <DetailTabs tabs={tabs} current={tab} href={here} label="Secciones de la subclase" />

      <section className="rounded-b-xl border border-t-0 border-line bg-panel" aria-label={tabs.find((t) => t.id === tab)?.label}>
        {tab === "tabla" && (
          <div className="p-5 sm:p-6">
            <h2 className="mb-2 font-heading text-lg font-bold text-fg">Tabla de {name.toLowerCase()}</h2>
            <p className="mb-4 text-sm text-muted">Los rasgos que te da la subclase en cada nivel de {parentName.toLowerCase()}. Pasa el ratón por un rasgo para ver su resumen o púlsalo para leerlo entero.</p>
            <ScrollFade className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full text-left text-sm">
                <thead className="bg-surface text-muted">
                  <tr>
                    <th scope="col" className="w-20 px-4 py-2.5 font-semibold">Nivel</th>
                    <th scope="col" className="px-4 py-2.5 font-semibold">Rasgos de subclase</th>
                    {hasSpells && <th scope="col" className="px-4 py-2.5 font-semibold">Conjuros</th>}
                  </tr>
                </thead>
                <tbody>
                  {levels.map((level) => {
                    const atLevel = features.filter((f) => f.level === level);
                    const spells = data.spells.filter((s) => s.level === level);
                    return (
                      <tr key={level} className="border-t border-line odd:bg-surface/40">
                        <td className="px-4 py-2 font-semibold text-fg">{level}</td>
                        <td className="px-4 py-2 text-fg">
                          {atLevel.map((f, i) => (
                            <span key={refKey(f.ref)}>{i > 0 && ", "}<FeatureLink feature={featureInfo(f.ref, f.level)} /></span>
                          ))}
                        </td>
                        {hasSpells && <td className="px-4 py-2 text-muted">{spells.map((s) => nameOf(s.ref)).join(", ")}</td>}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </ScrollFade>
          </div>
        )}

        {tab === "rasgos" && (
          <>
            <h2 className="border-b border-line px-5 py-4 font-heading text-lg font-bold text-fg">Rasgos de {name.toLowerCase()}</h2>
            <div className="p-4 sm:p-5"><FeatureRows features={features} byKey={byKey} /></div>
          </>
        )}
      </section>
    </div>
  );
}
