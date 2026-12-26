import type { ReactNode } from "react";
import Bbcode from "@/app/components/ui/Bbcode";
import { Dist } from "@/app/components/ui/DistanceUnit";
import RoundIcon from "@/app/components/ui/RoundIcon";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { spellClassNames, spellLevelLabel, spellSchoolName } from "@/lib/rules/dnd2024/spells/spellText";
import type { FormKind } from "@/lib/rules/entries/form";
import type { SpellData } from "@/lib/rules/types";

/** Lo que se enseña de un elemento: su icono, la línea bajo el nombre y sus datos (los vacíos se omiten). */
type View = { icon?: ReactNode; subtitle: string; facts: [string, string][] };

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

/* Página de un elemento de un libro propio: los mismos datos que su ficha en el resto de la web. */
export default function EntryView({ kind, entry, actions }: { kind: FormKind; entry: CatalogEntry; actions?: ReactNode }) {
  const name = entry.nameEs ?? entry.name;
  const view = VIEWS[kind](entry.data as never, name);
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
    </>
  );
}

const VIEWS: Record<FormKind, (data: never, name: string) => View> = { spell: spellView };
