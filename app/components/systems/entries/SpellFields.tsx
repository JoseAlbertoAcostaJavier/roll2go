"use client";

import { ABILITY_NAMES, CONDITION_NAMES, DAMAGE_TYPE_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import { SPELL_AREA_NAMES } from "@/lib/rules/dnd2024/spells/spellArea";
import type { SpellListOption } from "@/lib/rules/dnd2024/spells/spellFilters";
import { MISC_TAGS, SCHOOL_NAMES, spellLevelLabel } from "@/lib/rules/dnd2024/spells/spellTextClient";
import type { SpellFields as Fields } from "@/lib/rules/entries/spellForm";
import { CheckField, ChipsField, DistanceField, NumberField, Row, RowsField, Section, SelectField, TextField, type Option } from "./FormParts";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const byLabel = (a: Option, b: Option) => a[1].localeCompare(b[1], "es");
const LEVELS: Option[] = Array.from({ length: 10 }, (_, i) => [String(i), spellLevelLabel(i)]);
const SCHOOLS = (Object.entries(SCHOOL_NAMES) as Option[]).sort(byLabel);
const TIMES: Option[] = [["action", "Acción"], ["bonus", "Acción adicional"], ["reaction", "Reacción"], ["minute", "Minutos"], ["hour", "Horas"], ["text", "Otro"]];
const RANGES: Option[] = [["self", "Personal"], ["touch", "Toque"], ["feet", "Distancia"], ["miles", "Millas"], ["sight", "Vista"], ["unlimited", "Ilimitado"], ["special", "Especial"], ["text", "Otro"]];
const AREAS: Option[] = Object.entries(SPELL_AREA_NAMES).map(([id, name]) => [id, capital(name)] as const).sort(byLabel);
const DURATIONS: Option[] = [["instant", "Instantáneo"], ["timed", "Un tiempo"], ["permanent", "Hasta que se disipe"], ["trigger", "Hasta que se disipe o se active"], ["special", "Especial"], ["text", "Otro"]];
const UNITS: Option[] = [["round", "Asaltos"], ["minute", "Minutos"], ["hour", "Horas"], ["day", "Días"]];
const ABILITIES = Object.entries(ABILITY_NAMES) as Option[];
const DAMAGE = (Object.entries(DAMAGE_TYPE_NAMES) as Option[]).sort(byLabel);
// «Curación» sale sola de los dados de curación
const TAGS: Option[] = [
  ...Object.values(MISC_TAGS).filter((t) => t !== "Curación"),
  ...Object.values(CONDITION_NAMES).map((c) => `Estado: ${c.toLowerCase()}`),
].map((t) => [t, t] as const).sort(byLabel);

export default function SpellFields({ fields: f, set, classes, imported }: {
  fields: Fields; set: (patch: Partial<Fields>) => void; classes: SpellListOption[]; imported: boolean;
}) {
  const { time, range, duration } = f;
  return (
    <>
      <Section title="Lo básico">
        <Row cols={2}>
          <SelectField name="level" label="Nivel" value={String(f.level)} options={LEVELS} onChange={(v) => set({ level: Number(v) })} />
          <SelectField name="school" label="Escuela" value={f.school} options={SCHOOLS} empty="Elige una escuela" onChange={(school) => set({ school })} />
        </Row>
        <CheckField name="ritual" label="Se puede lanzar como ritual" checked={f.ritual} onChange={(ritual) => set({ ritual })} />
        <ChipsField
          name="classes" label="Clases que lo tienen en su lista" value={f.classes} options={classes.map((c) => [c.id, c.label] as const)} onChange={(v) => set({ classes: v })}
          hide={(v) => v.startsWith("subclass:")} hint="En estas clases saldrá al elegir conjuros."
        />
      </Section>

      <Section title="Lanzamiento">
        <Row>
          <SelectField name="time.unit" label="Tiempo de lanzamiento" value={time.unit} options={TIMES} onChange={(unit) => set({ time: { ...time, unit } })} />
          {(time.unit === "minute" || time.unit === "hour") && <NumberField name="time.amount" label="Cuánto" min={1} max={999} value={time.amount} onChange={(amount) => set({ time: { ...time, amount } })} />}
          {time.unit === "reaction" && <TextField name="time.text" label="Cuándo" placeholder="cuando te impacta un ataque" value={time.text} onChange={(text) => set({ time: { ...time, text } })} />}
          {time.unit === "text" && <TextField name="time.text" label="Texto" value={time.text} onChange={(text) => set({ time: { ...time, text } })} />}
        </Row>
        <Row cols={4}>
          <SelectField name="range.kind" label="Alcance" value={range.kind} options={RANGES} onChange={(kind) => set({ range: { ...range, kind } })} />
          {range.kind === "feet" && <DistanceField name="range.amount" label="Distancia" value={range.amount} onChange={(amount) => set({ range: { ...range, amount } })} />}
          {range.kind === "miles" && <NumberField name="range.amount" label="Millas" min={1} value={range.amount} onChange={(amount) => set({ range: { ...range, amount } })} />}
          {range.kind === "text" && <TextField name="range.text" label="Texto" value={range.text} onChange={(text) => set({ range: { ...range, text } })} />}
          {range.kind !== "text" && (
            <SelectField
              name="range.area" label="Área" value={range.area?.shape ?? ""} options={AREAS} empty="Sin área"
              onChange={(shape) => set({ range: { ...range, area: shape ? { shape, feet: range.area?.feet ?? 20 } : null } })}
            />
          )}
          {range.kind !== "text" && range.area && (
            <DistanceField name="range.feet" label="Tamaño" value={range.area.feet} onChange={(feet) => set({ range: { ...range, area: { shape: range.area!.shape, feet } } })} />
          )}
        </Row>
        <div>
          <div className="flex flex-wrap gap-x-6">
            <CheckField name="verbal" label="Verbal" checked={f.verbal} onChange={(verbal) => set({ verbal })} />
            <CheckField name="somatic" label="Somático" checked={f.somatic} onChange={(somatic) => set({ somatic })} />
            <CheckField name="hasMaterial" label="Material" checked={f.material !== null} onChange={(on) => set({ material: on ? "" : null })} />
          </div>
          {f.material !== null && <TextField name="material" label="Componente material" placeholder="una pluma de búho" value={f.material} onChange={(material) => set({ material })} />}
        </div>
        <Row>
          <SelectField name="duration.kind" label="Duración" value={duration.kind} options={DURATIONS} onChange={(kind) => set({ duration: { ...duration, kind } })} />
          {duration.kind === "timed" && (
            <>
              <NumberField name="duration.amount" label="Cuánto" min={1} max={999} value={duration.amount} onChange={(amount) => set({ duration: { ...duration, amount } })} />
              <SelectField name="duration.unit" label="Unidad" value={duration.unit} options={UNITS} onChange={(unit) => set({ duration: { ...duration, unit } })} />
            </>
          )}
          {duration.kind === "text" && <TextField name="duration.text" label="Texto" value={duration.text} onChange={(text) => set({ duration: { ...duration, text } })} />}
        </Row>
        <CheckField name="concentration" label="Requiere concentración" checked={f.concentration} onChange={(concentration) => set({ concentration })} />
      </Section>

      <Section title="Efecto">
        <CheckField name="attack" label="Hace un ataque de conjuro" checked={f.attack} onChange={(attack) => set({ attack })} hint="La ficha mostrará tu bonificador de ataque." />
        <Row>
          <SelectField name="save" label="Tirada de salvación" value={f.save} options={ABILITIES} empty="Ninguna" onChange={(save) => set({ save })} />
          <TextField name="damage" label="Daño" placeholder="8d6" maxLength={60} value={f.damage} onChange={(damage) => set({ damage })} />
          <TextField name="healing" label="Curación" placeholder="2d8" maxLength={60} value={f.healing} onChange={(healing) => set({ healing })} />
        </Row>
        <ChipsField name="damageTypes" label="Tipos de daño" value={f.damageTypes} options={DAMAGE} onChange={(damageTypes) => set({ damageTypes })} />
        {f.level === 0 && (
          <RowsField
            name="scaling" label="Daño según el nivel del personaje" addLabel="Añadir nivel" rowLabel={(i) => `nivel ${i + 1}`} max={10} sortable={false}
            value={f.scaling} onChange={(scaling) => set({ scaling })} blank={() => ({ level: [5, 11, 17][f.scaling.length] ?? NaN, dice: "" })}
          >
            {(s, change, i) => (
              <div className="grid grid-cols-2 gap-3">
                <NumberField name={`scaling.${i}.level`} label="Desde nivel" min={2} max={20} value={s.level} onChange={(level) => change({ level })} />
                <TextField name={`scaling.${i}.dice`} label="Daño" placeholder="2d10" maxLength={60} value={s.dice} onChange={(dice) => change({ dice })} />
              </div>
            )}
          </RowsField>
        )}
        {!imported && (
          <TextField
            name="higherLevels" label={f.level === 0 ? "Mejora del truco" : "Con un espacio de nivel superior"} rows={3} maxLength={5000} value={f.higherLevels}
            onChange={(higherLevels) => set({ higherLevels })} placeholder="El daño aumenta en 1d6 por cada nivel por encima de 3." hint="Se añade al final de la descripción."
          />
        )}
      </Section>

      <Section title="Etiquetas">
        <ChipsField name="tags" label="Para encontrarlo con los filtros" value={f.tags} options={TAGS} onChange={(tags) => set({ tags })} hint="El daño, la salvación, el área, la concentración y el ritual se añaden solos." />
      </Section>
    </>
  );
}
