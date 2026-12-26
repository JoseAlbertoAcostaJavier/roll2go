import type { ReactNode } from "react";
import BackgroundSuggestions from "@/app/components/systems/BackgroundSuggestions";
import Bbcode from "@/app/components/ui/Bbcode";
import { Dist } from "@/app/components/ui/DistanceUnit";
import RoundIcon from "@/app/components/ui/RoundIcon";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { spellClassNames, spellLevelLabel, spellSchoolName } from "@/lib/rules/dnd2024/spells/spellText";
import type { InventoryItem } from "@/lib/rules/dnd2024/sheet/sheet";
import { equipmentOptionText } from "@/lib/rules/catalog/catalogPages";
import type { FormKind } from "@/lib/rules/entries/form";
import { itemDetails } from "@/lib/rules/dnd2024/sheet/itemDetails";
import { ABILITY_NAMES, defenseTypeName, fmtMod, MASTERY_TEXTS, masteryName, skillName, toolName, weaponCategoryName } from "@/lib/rules/dnd2024/sheet/labels";
import { ABILITIES, type BackgroundData, type ItemData, type Ref, type SpellData } from "@/lib/rules/types";

/** Las criaturas se ven en el Bestiario. */
type ViewKind = Exclude<FormKind, "monster">;

/** Lo que se enseña de un elemento: su icono, la línea bajo el nombre y sus datos (los vacíos se omiten). */
type View = { icon?: ReactNode; subtitle: string; facts: [string, string][]; after?: [title: string, content: ReactNode] };

function spellView(d: SpellData, name: string): View {
  const roll = d.tags.filter((t) => t === "Ataque de conjuro" || t.startsWith("Salvación de"));
  return {
    icon: <RoundIcon kind="school" id={d.school} label={name} size={56} />,
    subtitle: [spellLevelLabel(d.level), spellSchoolName(d.school), d.ritual && "Ritual"].filter(Boolean).join(" · "),
    facts: [
      ["Tiempo de lanzamiento", d.time], ["Alcance", d.range], ["Componentes", d.components], ["Duración", d.duration],
      ["Ataque o salvación", roll.join(", ")], ["Daño", d.damage?.dice ?? ""], ["Curación", d.healing?.dice ?? ""],
      ["Daño según el nivel", (d.damage?.scaling ?? []).map((s) => `nivel ${s.level}: ${s.dice}`).join(", ")],
      ["Clases", spellClassNames(d.classes).join(", ")], ["Etiquetas", d.tags.filter((t) => !roll.includes(t)).join(", ")],
    ],
  };
}

const BONUS_LABELS = { ac: "a la CA", saves: "a las salvaciones", attack: "al ataque", damage: "al daño", spellAttack: "al ataque de conjuro", spellDc: "a la CD de conjuros" } as const;
const DEFENSE_LABELS = [["resist", "Resistencias"], ["immune", "Inmunidades"], ["vulnerable", "Vulnerabilidades"], ["conditionImmune", "Inmune a estados"]] as const;

function itemView(d: ItemData, name: string, entry: CatalogEntry): View {
  // Las mismas filas que la ficha de un objeto, sin lo que depende del personaje
  const details = itemDetails({ id: "", name, ref: entry.ref, quantity: 1, notes: "" } as InventoryItem, entry, { capacityText: null, location: "" });
  const b = d.bonuses ?? {};
  const scores = (list: typeof b.setScores, text: (a: string, v: number) => string) => ABILITIES.flatMap((a) => (list?.[a] ? [text(ABILITY_NAMES[a], list[a])] : []));
  const mastery = d.weapon?.mastery;
  const masteryText = mastery && MASTERY_TEXTS[mastery.toLowerCase()];
  return {
    // eslint-disable-next-line @next/next/no-img-element
    icon: <img src={`/assets/icons/${details.icon === "weapon" ? "Melee%20Weapons" : "Items"}.svg`} alt="" width={56} height={56} className="size-14 shrink-0 rounded-md" />,
    subtitle: [details.subtitle, d.weapon?.category && weaponCategoryName(d.weapon.category).toLowerCase(), d.attunement && "requiere sintonización"].filter(Boolean).join(", "),
    facts: [
      ...details.rows.filter((r) => r.label !== "Competente" && r.label !== "Cantidad").map((r) => [r.label, r.value] as [string, string]),
      ["Bonificadores", (Object.keys(BONUS_LABELS) as (keyof typeof BONUS_LABELS)[]).flatMap((k) => (b[k] ? [`${fmtMod(b[k])} ${BONUS_LABELS[k]}`] : [])).join(", ")],
      ["Características", [...scores(b.setScores, (a, v) => `${a} ${v}`), ...scores(b.addScores, (a, v) => `${a} ${fmtMod(v)}`)].join(", ")],
      ["Velocidad", b.walk ? `${b.walk} pies` : ""],
      ...DEFENSE_LABELS.map(([kind, label]) => [
        label, (d.defenses?.[kind] ?? []).map((x) => (typeof x === "string" ? defenseTypeName(kind, x) : `${x.choose.count} a elegir entre ${x.choose.from.map((t) => defenseTypeName(kind, t)).join(", ")}`)).join(", "),
      ] as [string, string]),
    ],
    ...(masteryText ? { after: [`Maestría: ${masteryName(mastery)}`, <Dist key="mastery">{masteryText}</Dist>] as [string, ReactNode] } : {}),
  };
}

function backgroundView(d: BackgroundData, _name: string, _entry: CatalogEntry, nameOf: (ref: Ref) => string): View {
  return {
    subtitle: "Trasfondo",
    facts: [
      ["Características que mejora", d.abilities.length < 6 ? d.abilities.map((a) => ABILITY_NAMES[a]).join(", ") : ""], ["Dote de origen", d.feat ? nameOf(d.feat) : ""],
      ["Habilidades", d.skills.map(skillName).join(", ")], ["Herramientas", d.tools.map(toolName).join(", ")],
      ...Object.entries(d.equipment).map(([letter, packs]) => [`Equipo, opción ${letter}`, equipmentOptionText(packs, nameOf)] as [string, string]),
    ],
    ...(d.suggestions ? { after: ["Sugerencias", <BackgroundSuggestions key="suggestions" suggestions={d.suggestions} />] as [string, ReactNode] } : {}),
  };
}

/* Página de un elemento de un libro propio: los mismos datos que su ficha en el resto de la web. */
export default function EntryView({ kind, entry, nameOf, actions }: { kind: ViewKind; entry: CatalogEntry; /** Nombre de lo que cita (dote, equipo). */ nameOf: (ref: Ref) => string; actions?: ReactNode }) {
  const name = entry.nameEs ?? entry.name;
  const view = VIEWS[kind](entry.data as never, name, entry, nameOf);
  const facts = view.facts.filter(([, value]) => value);
  const description = entry.descriptionEs || entry.description;
  return (
    <>
      <header className="mb-5 flex items-start gap-4">
        {view.icon}
        <div className="min-w-0">
          <h1 id="entry-title" className="font-heading text-3xl font-extrabold leading-tight text-fg wrap-anywhere">{name}</h1>
          <p className="mt-1 text-muted">{view.subtitle}</p>
        </div>
      </header>
      {actions}
      <dl className="detail-facts grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
        <div><dt>Origen</dt><dd>{entry.bookName}</dd></div>
        {facts.map(([label, value]) => <div key={label} className="min-w-0"><dt>{label}</dt><dd><Dist>{value}</Dist></dd></div>)}
      </dl>
      {description ? <Bbcode source={description} /> : <p className="text-sm text-muted">Sin descripción.</p>}
      {view.after && (
        <section className="mt-6 border-t border-line pt-5">
          <h2 className="mb-1 font-bold">{view.after[0]}</h2>
          <div className="text-muted">{view.after[1]}</div>
        </section>
      )}
    </>
  );
}

const VIEWS: Record<ViewKind, (data: never, name: string, entry: CatalogEntry, nameOf: (ref: Ref) => string) => View> = { spell: spellView, item: itemView, background: backgroundView };
