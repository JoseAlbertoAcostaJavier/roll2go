"use client";

import BbcodeEditor from "@/app/components/ui/BbcodeEditor";
import { labelClass } from "@/app/components/ui/formStyles";
import { alignmentLabel, CHALLENGE_RATINGS, HABITATS, habitatLabel, monsterTypeLabel, SIZES } from "@/lib/rules/dnd2024/catalog/monsterLabels";
import { CREATURE_TYPES } from "@/lib/rules/dnd2024/optionFilters";
import { ABILITY_NAMES, CONDITION_NAMES, DAMAGE_TYPE_NAMES, fmtMod, SKILL_NAMES } from "@/lib/rules/dnd2024/sheet/labels";
import {
  ALIGNMENT_CODES, autoInitiative, autoPassive, MAX_BLOCK_TEXT, MAX_MONSTER_BLOCKS, type MonsterFields as Fields, type MONSTER_SECTIONS,
} from "@/lib/rules/entries/monsterForm";
import { ABILITIES, type Ability } from "@/lib/rules/types";
import { CheckField, ChipsField, DistanceField, FieldError, fieldId, LinesField, NumberField, Row, RowsField, Section, SelectField, TextField, type Option } from "./FormParts";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sorted = (o: Record<string, string>): Option[] => Object.entries(o).map(([id, name]) => [id, capital(name)] as const).sort((a, b) => a[1].localeCompare(b[1], "es"));
const TYPES = sorted(CREATURE_TYPES);
const ALIGNMENTS: Option[] = Object.entries(ALIGNMENT_CODES).map(([code, a]) => [code, alignmentLabel(a)] as const);
const RATINGS: Option[] = CHALLENGE_RATINGS.map((cr) => [cr, cr] as const);
const SPEEDS = [["walk", "Caminar"], ["fly", "Volar"], ["swim", "Nadar"], ["climb", "Trepar"], ["burrow", "Excavar"]] as const;
const SENSES = [["darkvision", "Visión en la oscuridad"], ["blindsight", "Vista ciega"], ["tremorsense", "Sentido de la vibración"], ["truesight", "Visión verdadera"]] as const;
const DEFENSES = [["resist", "Resistencias"], ["immune", "Inmunidades"], ["vulnerable", "Vulnerabilidades"], ["conditionImmune", "Inmune a estados"]] as const;
const DAMAGE = sorted(DAMAGE_TYPE_NAMES);
const CONDITIONS = sorted(CONDITION_NAMES);
const ABILITY_OPTIONS = Object.entries(ABILITY_NAMES) as Option[];
const SKILLS = sorted(SKILL_NAMES);
const BLOCKS: Record<(typeof MONSTER_SECTIONS)[number], { title: string; add: string; one: string }> = {
  traits: { title: "Rasgos", add: "Añadir rasgo", one: "rasgo" },
  actions: { title: "Acciones", add: "Añadir acción", one: "acción" },
  bonus: { title: "Acciones adicionales", add: "Añadir acción adicional", one: "acción adicional" },
  reactions: { title: "Reacciones", add: "Añadir reacción", one: "reacción" },
  legendary: { title: "Acciones legendarias", add: "Añadir acción legendaria", one: "acción legendaria" },
};
/** La opción guardada que no está en la lista (de una importación) sale como una más. */
const withKept = (options: Option[], values: string[], label: (v: string) => string): Option[] =>
  [...options, ...values.filter((v) => v && !options.some(([o]) => o === v)).map((v) => [v, label(v)] as const)];

export default function MonsterFields({ fields: f, set }: { fields: Fields; set: (patch: Partial<Fields>) => void }) {
  const feet = (v: number) => (Number.isNaN(v) ? null : v);
  return (
    <>
      <Section title="Lo básico">
        <Row>
          <SelectField name="type" label="Tipo" value={f.type} options={withKept(TYPES, [f.type], monsterTypeLabel)} empty="Elige un tipo" onChange={(type) => set({ type })} />
          <SelectField name="alignment" label="Alineamiento" value={f.alignment} options={withKept(ALIGNMENTS, [f.alignment], (v) => alignmentLabel([v]))} empty="—" onChange={(alignment) => set({ alignment })} />
          <SelectField name="cr" label="Valor de desafío" value={f.cr} options={withKept(RATINGS, [f.cr], (v) => v)} empty="Sin valor de desafío" onChange={(cr) => set({ cr })} />
        </Row>
        <ChipsField name="size" label="Tamaño" value={f.size} options={Object.entries(SIZES)} onChange={(size) => set({ size })} />
        <LinesField name="tags" label="Subtipo" rows={2} value={f.tags} onChange={(tags) => set({ tags })} hint="Uno por línea: orco, goblinoide, demonio…" />
      </Section>

      <Section title="Combate">
        <Row>
          <NumberField name="ac" label="Clase de armadura" min={0} value={f.ac} onChange={(ac) => set({ ac })} />
          <TextField name="acNote" label="De qué es la CA" placeholder="armadura natural" value={f.acNote} onChange={(acNote) => set({ acNote })} />
          <AutoField name="initiative" label="Iniciativa" value={f.initiative} auto={autoInitiative(f)} onChange={(initiative) => set({ initiative })} />
          <NumberField name="hp" label="Puntos de golpe" min={0} value={f.hp} onChange={(hp) => set({ hp })} />
          <TextField name="hpFormula" label="Dados de golpe" placeholder="7d8+7" value={f.hpFormula} onChange={(hpFormula) => set({ hpFormula })} />
        </Row>
        <Group label="Velocidad">
          {SPEEDS.map(([id, label]) => (
            <DistanceField key={id} name={`speed.${id}`} label={label} value={f.speed[id] ?? NaN} onChange={(v) => set({ speed: { ...f.speed, [id]: feet(v) } })} />
          ))}
        </Group>
      </Section>

      <Section title="Características">
        <Row>
          {ABILITIES.map((a: Ability) => (
            <NumberField
              key={a} name={`abilities.${a}`} label={ABILITY_NAMES[a]} min={1} max={30} value={f.abilities[a]} onChange={(v) => set({ abilities: { ...f.abilities, [a]: v } })}
              hint={f.abilities[a] >= 1 ? `Modificador ${fmtMod(Math.floor((f.abilities[a] - 10) / 2))}` : undefined}
            />
          ))}
        </Row>
        <div className="grid gap-5 lg:grid-cols-2">
          <Bonuses name="saves" label="Tiradas de salvación con competencia" add="Añadir salvación" one="salvación" options={ABILITY_OPTIONS} value={f.saves} onChange={(saves) => set({ saves })} />
          <Bonuses name="skills" label="Habilidades" add="Añadir habilidad" one="habilidad" options={SKILLS} value={f.skills} onChange={(skills) => set({ skills })} />
        </div>
      </Section>

      <Section title="Sentidos e idiomas">
        <Group label="Sentidos">
          {SENSES.map(([id, label]) => (
            <DistanceField key={id} name={`senses.${id}`} label={label} value={f.senses[id] ?? NaN} onChange={(v) => set({ senses: { ...f.senses, [id]: feet(v) } })} />
          ))}
          <AutoField name="passive" label="Percepción pasiva" value={f.passive} auto={autoPassive(f)} onChange={(passive) => set({ passive })} />
        </Group>
        <Row>
          <LinesField name="senses.other" label="Otros sentidos" rows={3} value={f.senses.other} onChange={(other) => set({ senses: { ...f.senses, other } })} hint="Uno por línea." />
          <LinesField name="languages" label="Idiomas" rows={3} value={f.languages} onChange={(languages) => set({ languages })} hint="Uno por línea." />
          <LinesField name="gear" label="Equipo" rows={3} value={f.gear} onChange={(gear) => set({ gear })} hint="Un objeto por línea." />
        </Row>
      </Section>

      <Section title="Defensas y hábitat">
        {DEFENSES.map(([id, label]) => (
          <ChipsField key={id} name={id} label={label} value={f[id]} options={id === "conditionImmune" ? CONDITIONS : DAMAGE} onChange={(v) => set({ [id]: v })} />
        ))}
        <ChipsField
          name="environment" label="Hábitat" value={f.environment} onChange={(environment) => set({ environment })}
          options={withKept(sorted(HABITATS), f.environment, habitatLabel)}
        />
      </Section>

      {(Object.keys(BLOCKS) as (keyof typeof BLOCKS)[]).map((id) => (
        <Section key={id} title={BLOCKS[id].title}>
          <RowsField
            name={id} label={BLOCKS[id].title} hideLabel addLabel={BLOCKS[id].add} rowLabel={(i) => `${BLOCKS[id].one} ${i + 1}`} max={MAX_MONSTER_BLOCKS}
            value={f[id]} onChange={(v) => set({ [id]: v })} blank={() => ({ name: "", text: "" })}
          >
            {(b, change, i) => (
              <div className="space-y-3">
                <TextField name={`${id}.${i}.name`} label="Nombre" maxLength={120} value={b.name} onChange={(name) => change({ name })} />
                <div>
                  <label htmlFor={fieldId(`${id}.${i}.text`)} className={labelClass}>Texto</label>
                  <BbcodeEditor id={fieldId(`${id}.${i}.text`)} rows={5} maxLength={MAX_BLOCK_TEXT} value={b.text} onChange={(text) => change({ text })} />
                  <FieldError name={`${id}.${i}.text`} />
                </div>
              </div>
            )}
          </RowsField>
        </Section>
      ))}
    </>
  );
}

function Group({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className={labelClass}>{label}</legend>
      <Row>{children}</Row>
    </fieldset>
  );
}

/** Un número que se calcula solo mientras no se escriba otro. */
function AutoField({ name, label, value, auto, onChange }: { name: string; label: string; value: number | null; auto: number; onChange: (v: number | null) => void }) {
  return (
    <div>
      <NumberField name={name} label={label} value={value ?? auto} onChange={onChange} />
      <CheckField name={`${name}.auto`} label="Calcular" checked={value === null} onChange={(on) => onChange(on ? null : auto)} />
    </div>
  );
}

function Bonuses({ name, label, add, one, options, value, onChange }: {
  name: "saves" | "skills"; label: string; add: string; one: string; options: Option[]; value: Fields["saves"]; onChange: (v: Fields["saves"]) => void;
}) {
  const free = () => options.find(([id]) => !value.some((v) => v.id === id))?.[0] ?? "";
  return (
    <RowsField name={name} label={label} addLabel={add} rowLabel={(i) => `${one} ${i + 1}`} max={options.length} sortable={false} value={value} onChange={onChange} blank={() => ({ id: free(), bonus: "" })}>
      {(b, change, i) => (
        <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)] gap-3">
          <SelectField name={`${name}.${i}.id`} label={capital(one)} value={b.id} options={withKept(options, [b.id], (v) => v)} onChange={(id) => change({ id })} />
          <TextField name={`${name}.${i}.bonus`} label="Bonif." placeholder="+4" maxLength={40} value={b.bonus} onChange={(bonus) => change({ bonus })} />
        </div>
      )}
    </RowsField>
  );
}
