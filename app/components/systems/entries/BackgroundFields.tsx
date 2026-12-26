"use client";

import { useEffect, useMemo, useState } from "react";
import RuleSelect from "@/app/components/characters/creator/RuleSelect";
import { labelClass } from "@/app/components/ui/formStyles";
import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import type { ItemRow } from "@/lib/rules/catalog/itemRows";
import type { BookEdition, EntryOption } from "@/lib/rules/catalog/types";
import { SUGGESTION_TITLES } from "@/lib/rules/dnd2024/sheet/backgroundSuggestions";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { ABILITY_NAMES, CHOICE_LABELS, SKILL_NAMES, TOOL_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { SUGGESTION_LISTS, type BackgroundFields as Fields } from "@/lib/rules/entries/backgroundForm";
import type { Ref } from "@/lib/rules/types";
import EquipmentField from "./EquipmentField";
import { ChipsField, FieldError, fieldId, LinesField, Row, Section, TextField, type Option } from "./FormParts";

type LinkOptions = { feats: EntryOption[]; items: ItemRow[] };

const byName = (a: Option, b: Option) => a[1].localeCompare(b[1], "es");
const SKILLS = (Object.entries(SKILL_NAMES) as Option[]).sort(byName);
// «Naipes» tiene dos ids en 5etools: se ofrece el del Manual del Jugador de 2024
const TOOLS: Option[] = [
  ...["anyArtisansTool", "anyGamingSet", "anyMusicalInstrument"].map((id) => [id, CHOICE_LABELS[id]] as const),
  ...(Object.entries(TOOL_NAMES) as Option[]).filter(([id]) => id !== "playing card set").sort(byName),
];
const KNOWN_TOOLS = new Set(TOOLS.map(([id]) => id));
const isKnownTool = (t: string) => KNOWN_TOOLS.has(t);

/** La entrada citada como opción aunque no esté en la lista (la de otro libro, que trajo una importación). */
export const optionFor = (ref: Ref | null, options: EntryOption[]): EntryOption[] =>
  !ref || options.some((o) => o.ref.book === ref.book && o.ref.key === ref.key) ? options
    : [{ ref, name: bareName(ref.key), nameEs: null, bookName: "", srd52: false, data: null }, ...options];

/* Campos de un trasfondo. Los de 2024 mejoran tres características y dan una dote de origen; los de 2014 tienen un rasgo propio.
   Lo escrito en unos no se pierde al cambiar a un libro de la otra edición. */
export default function BackgroundFields({ fields: f, set, bookId, edition }: { fields: Fields; set: (patch: Partial<Fields>) => void; bookId: string; edition: BookEdition }) {
  const [loaded, setLoaded] = useState<{ book: string; options: LinkOptions | null } | null>(null);
  useEffect(() => {
    let stale = false;
    fetch(`/api/books/${bookId}/options`)
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((options: LinkOptions | null) => { if (!stale) setLoaded({ book: bookId, options }); });
    return () => { stale = true; };
  }, [bookId]);
  const ready = loaded?.book === bookId ? loaded : null;
  const feats = useMemo(() => optionFor(f.feat, ready?.options?.feats ?? []), [ready, f.feat]);
  const s = f.suggestions;
  const suggest = (patch: Partial<Fields["suggestions"]>) => set({ suggestions: { ...s, ...patch } });
  const is2024 = edition === "2024";

  return (
    <>
      {ready && !ready.options && <p role="alert" className="text-sm font-semibold text-brand-soft">No se pudieron cargar las dotes y los objetos. Recarga la página para elegirlos.</p>}
      <Section title={is2024 ? "Características y dote" : "Rasgo del trasfondo"}>
        {is2024 ? (
          <>
            <ChipsField name="abilities" label="Características que mejora" hint="Elige tres." value={f.abilities} options={Object.entries(ABILITY_NAMES) as Option[]} onChange={(abilities) => set({ abilities })} />
            <div className="max-w-md">
              <RuleSelect id={fieldId("feat")} label="Dote de origen" options={feats} value={f.feat} onChange={(feat) => set({ feat })} showEdition placeholder={ready ? "La elige el jugador" : "Cargando…"} />
              <FieldError name="feat" />
            </div>
          </>
        ) : (
          <>
            <TextField name="feature.name" label="Nombre del rasgo" maxLength={120} placeholder="Refugio de los fieles" value={f.feature.name} onChange={(name) => set({ feature: { ...f.feature, name } })} />
            <Editor name="feature.text" label="Qué hace" value={f.feature.text} onChange={(text) => set({ feature: { ...f.feature, text } })} />
          </>
        )}
      </Section>

      <Section title="Competencias">
        <ChipsField name="skills" label="Habilidades" value={f.skills} options={SKILLS} onChange={(skills) => set({ skills })} />
        <ChipsField
          name="tools" label="Herramientas" options={TOOLS} hide={() => true} value={f.tools}
          onChange={(tools) => set({ tools })}
        />
        <LinesField
          name="tools.other" label="Otras herramientas o vehículos" rows={2} hint="Uno por línea." value={f.tools.filter((t) => !isKnownTool(t))}
          onChange={(other) => set({ tools: [...f.tools.filter(isKnownTool), ...other] })}
        />
      </Section>

      <Section title="Equipo inicial">
        <EquipmentField value={f.equipment} onChange={(equipment) => set({ equipment })} items={ready?.options?.items ?? null} />
      </Section>

      <Section title="Sugerencias para la ficha">
        <p className="text-sm text-muted">Quien lleve este trasfondo podrá elegirlas o tirar un dado en la pestaña Trasfondo de su ficha.</p>
        <Editor name="suggestions.text" label="Texto de introducción" value={s.text} onChange={(text) => suggest({ text })} />
        <Row cols={2}>
          {SUGGESTION_LISTS.map((id) => (
            <LinesField key={id} name={`suggestions.${id}`} label={SUGGESTION_TITLES[id]} rows={6} hint="Uno por línea." value={s[id]} onChange={(v) => suggest({ [id]: v })} />
          ))}
        </Row>
        <fieldset className="min-w-0 space-y-4 rounded-md border border-line p-4">
          <legend className="px-1 text-sm font-semibold">Especialidad</legend>
          <TextField
            name="suggestions.specialty.name" label="Nombre" maxLength={120} placeholder="Truco favorito" value={s.specialty.name}
            onChange={(name) => suggest({ specialty: { ...s.specialty, name } })}
          />
          <Editor name="suggestions.specialty.text" label="Texto" value={s.specialty.text} onChange={(text) => suggest({ specialty: { ...s.specialty, text } })} />
          <LinesField name="suggestions.specialty.options" label="Opciones" rows={6} hint="Una por línea." value={s.specialty.options} onChange={(options) => suggest({ specialty: { ...s.specialty, options } })} />
        </fieldset>
      </Section>
    </>
  );
}

function Editor({ name, label, value, onChange }: { name: string; label: string; value: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label htmlFor={fieldId(name)} className={labelClass}>{label}</label>
      <BbcodeEditor id={fieldId(name)} rows={4} maxLength={5000} value={value} onChange={onChange} />
      <FieldError name={name} />
    </div>
  );
}
