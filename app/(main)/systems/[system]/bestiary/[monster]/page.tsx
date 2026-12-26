import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { getCurrentUser } from "@/lib/server/auth/currentUser";
import { bookKeysOf, coreBookIds } from "@/lib/server/catalog/books";
import { getEntry, listMonsters, usableBooks } from "@/lib/server/catalog/catalog";
import { editableEntryId } from "@/lib/server/books/entries";
import { findBySlug, isWritten, keptQuery, monsterHref } from "@/lib/rules/catalog/slugs";
import {
  alignmentLabel, conditionLabel, crLabel, damageLabel, habitatLabel, languageLabel, MONSTER_CATEGORIES, monsterCategory, monsterSizeLabel,
  monsterTagLabel, monsterTypeLabel, senseLabel, speedLabel, xpForCr,
} from "@/lib/rules/dnd2024/catalog/monsterLabels";
import { gearLabel, monsterBlocks, type MonsterBlockView } from "@/lib/rules/dnd2024/catalog/monsterText";
import { inlineTags } from "@/lib/rules/import/toBbcode";
import { ABILITY_ABBR, ABILITY_NAMES, fmtMod, skillName } from "@/lib/rules/dnd2024/sheet/labels";
import { validateEntryData } from "@/lib/rules/schemas";
import type { Ability, MonsterData } from "@/lib/rules/types";
import { bbcodeToText } from "@/lib/utils/bbcode";
import { systemById } from "@/lib/utils/systems";
import BasicRulesBadge from "@/app/components/systems/BasicRulesBadge";
import { CompendiumCrumbs } from "@/app/components/systems/CatalogHeader";
import OwnEntryActions from "@/app/components/systems/entries/OwnEntryActions";
import ShareButton from "@/app/components/systems/ShareButton";
import Bbcode from "@/app/components/ui/Bbcode";
import { Dist } from "@/app/components/ui/DistanceUnit";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";

type Props = {
  params: Promise<{ system: string; monster: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function load({ params }: Props) {
  const { system, monster } = await params;
  const user = await getCurrentUser();
  const books = await usableBooks({ userId: user?.id ?? null, systemId: system });
  const [all, core, keys] = await Promise.all([listMonsters(books), coreBookIds(), bookKeysOf(books)]);
  const match = findBySlug(all, decodeURIComponent(monster), keys, core);
  return { system, userId: user?.id ?? null, match, canonical: match ? monsterHref(system, match.entry, keys) : "" };
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { match } = await load(props);
  return { title: match ? (match.entry.nameEs ?? match.entry.name) : "Criatura" };
}

const SECTIONS = { traits: "Rasgos", actions: "Acciones", bonus: "Acciones adicionales", reactions: "Reacciones", legendary: "Acciones legendarias" };
const ABILITIES = Object.keys(ABILITY_NAMES) as Ability[];
const plain = (text: string) => bbcodeToText(inlineTags(text));

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return <div><dt className="inline font-semibold text-fg">{label}: </dt><dd className="inline">{children}</dd></div>;
}

function Block({ block: b }: { block: MonsterBlockView }) {
  return (
    <div className="mb-3 text-sm leading-relaxed [&>div]:inline">
      <h3 className="inline font-body! font-bold text-fg">
        {b.name}{b.original && <span className="font-normal text-muted"> [{b.original}]</span>}.
      </h3>{" "}
      <Bbcode source={b.text} />
    </div>
  );
}

// Perfil de una criatura en dos columnas continuas, como en Nivel20
export default async function MonsterPage(props: Props) {
  const { system, userId, match, canonical } = await load(props);
  if (!match) notFound();
  if (!match.canonical) permanentRedirect(`${canonical}${keptQuery(await props.searchParams)}`);
  const [entry, ownId] = await Promise.all([getEntry(match.entry.ref), editableEntryId(userId, match.entry.ref)]);
  if (!entry || !validateEntryData("monster", entry.data).ok) notFound();

  const d = entry.data as MonsterData;
  const name = entry.nameEs ?? entry.name;
  const base = `/systems/${encodeURIComponent(system)}`;
  const { traits, actions, bonus, reactions, legendary } = d;
  const blocks = monsterBlocks({ traits, actions, bonus, reactions, legendary }, { spanish: isWritten(entry.ref.key) });
  const description = entry.descriptionEs || entry.description;
  const english = Object.values(blocks).flat().some((b) => !b.translated);
  const xp = xpForCr(d.cr);
  const tags = d.tags.length ? ` (${d.tags.map(monsterTagLabel).join(", ")})` : "";
  const acNote = plain(d.acNote).replace(/^natural armor$/i, "armadura natural");
  const list = (values: string[], label: (v: string) => string) => values.map((v) => label(plain(v))).join(", ");
  const saves = ABILITIES.filter((a) => d.saves?.[a]).map((a) => `${ABILITY_NAMES[a]} ${d.saves[a]}`).join(", ");
  const skills = Object.entries(d.skills ?? {}).map(([s, v]) => `${skillName(s)} ${v}`).sort((a, b) => a.localeCompare(b, "es")).join(", ");
  const details: [string, string][] = [
    ["Tiradas de salvación", saves],
    ["Habilidades", skills],
    ["Sentidos", [...d.senses.map((s) => senseLabel(plain(s))), ...(d.passive ? [`Percepción pasiva ${d.passive}`] : [])].join(", ")],
    ["Idiomas", list(d.languages, languageLabel) || "ninguno"],
    ["Vulnerabilidades al daño", list(d.vulnerable, damageLabel)],
    ["Resistencias al daño", list(d.resist, damageLabel)],
    ["Inmunidades al daño", list(d.immune, damageLabel)],
    ["Inmunidades a estados", list(d.conditionImmune, conditionLabel)],
    ["Hábitat", list(d.environment, habitatLabel)],
  ];

  return (
    <div className="mx-auto max-w-app px-5 py-10">
      <CompendiumCrumbs trail={[{ href: base, label: systemById(system)?.name ?? system }, { href: `${base}/bestiary`, label: "Bestiario" }, { label: name }]} />
      <article aria-labelledby="monster-title" className="animate-fade-up rounded-xl border border-line bg-panel p-5 shadow-sm sm:p-6">
        <header className="mb-5">
          <h1 id="monster-title" className="font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere">{name}</h1>
          <p className="mt-1 italic text-muted">
            {monsterTypeLabel(d.type)}{tags} {monsterSizeLabel(d.size, d.type)}{d.alignment.length > 0 && `, ${alignmentLabel(d.alignment)}`}
          </p>
        </header>
        {ownId && <OwnEntryActions system={system} bookId={entry.ref.book} entryId={ownId} name={name} />}

        <div className="gap-10 [column-rule:1px_solid_var(--color-line)] lg:columns-2">
          {entry.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entry.imageUrl} alt="" className="mb-4 max-h-96 w-full break-inside-avoid rounded-lg object-contain" />
          )}
          <dl className="space-y-1 text-sm">
            <Fact label="Origen">
              {entry.srd52 ? <BasicRulesBadge label size={13} /> : <span className="text-brand-soft">{entry.bookName}{entry.page ? `, pág. ${entry.page}` : ""}</span>}
            </Fact>
            <Fact label="Categoría">{MONSTER_CATEGORIES[monsterCategory(d.type)]}</Fact>
            <Fact label="Clase de armadura">{d.ac ? `${d.ac}${acNote ? ` (${acNote})` : ""}` : acNote || "—"}</Fact>
            {d.initiative !== undefined && <Fact label="Iniciativa">{fmtMod(d.initiative)}</Fact>}
            <Fact label="Puntos de golpe">{d.hp ? `${d.hp}${d.hpFormula ? ` (${d.hpFormula})` : ""}` : plain(d.hpFormula) || "—"}</Fact>
            <Fact label="Valor de desafío">{crLabel(d.cr)}{xp !== null && ` (${xp.toLocaleString("es-ES")} PX)`}</Fact>
            <Fact label="Velocidad"><Dist>{speedLabel(d.speed ?? {})}</Dist></Fact>
            {!!d.gear?.length && <Fact label="Equipo">{d.gear.map(gearLabel).join(", ")}</Fact>}
          </dl>

          <table className="my-4 w-full break-inside-avoid border-y border-line-strong text-center text-sm tabular-nums">
            <thead>
              <tr className="border-b border-line-strong">
                {ABILITIES.map((a) => <th key={a} scope="col" className="py-1.5 font-bold text-fg"><abbr title={ABILITY_NAMES[a]} className="no-underline">{ABILITY_ABBR[a]}</abbr></th>)}
              </tr>
            </thead>
            <tbody>
              <tr>{ABILITIES.map((a) => <td key={a} className="py-1.5">{d.abilities[a] ? `${d.abilities[a]} (${fmtMod(Math.floor((d.abilities[a] - 10) / 2))})` : "—"}</td>)}</tr>
            </tbody>
          </table>

          <dl className="space-y-1 text-sm">
            {details.filter(([, value]) => value).map(([label, value]) => <Fact key={label} label={label}><Dist>{value}</Dist></Fact>)}
          </dl>

          {english && (
            <p className="mt-4 text-xs text-muted"><UntranslatedTag className="mr-1" /> Parte de los rasgos y acciones solo está en inglés.</p>
          )}
          {(Object.keys(SECTIONS) as (keyof typeof SECTIONS)[]).map((id) => blocks[id].length > 0 && (
            <section key={id} aria-labelledby={`monster-${id}`} className="mt-5">
              <h2 id={`monster-${id}`} className="mb-3 break-after-avoid border-b border-line-strong pb-1.5 font-heading text-lg font-bold text-fg">{SECTIONS[id]}</h2>
              {blocks[id].map((b, i) => <Block key={i} block={b} />)}
            </section>
          ))}
          {description && (
            <section aria-labelledby="monster-description" className="mt-5">
              <h2 id="monster-description" className="mb-3 break-after-avoid border-b border-line-strong pb-1.5 font-heading text-lg font-bold text-fg">Descripción</h2>
              <Bbcode source={description} className="text-sm" />
            </section>
          )}
        </div>
        <div className="mt-5 flex justify-center border-t border-line pt-4"><ShareButton /></div>
      </article>
    </div>
  );
}
