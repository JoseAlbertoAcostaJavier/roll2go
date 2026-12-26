"use client";

import { useCallback } from "react";
import RuleSelect from "@/app/components/characters/creator/RuleSelect";
import { filterItemRows, NO_ITEM_FILTERS, type ItemRow } from "@/lib/rules/catalog/itemRows";
import type { EntryOption } from "@/lib/rules/catalog/types";
import { bareName } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { CHOICE_KIND_LABELS, MAX_EQUIPMENT_OPTIONS, MAX_PACKS, NEW_PACK, type BackgroundFields, type PackField } from "@/lib/rules/entries/backgroundForm";
import { COINS } from "@/lib/rules/entries/itemForm";
import type { ChoiceKind, Ref } from "@/lib/rules/types";
import { FieldError, fieldId, NumberField, RowsField, SelectField, TextField, type Option } from "./FormParts";

const KINDS: Option[] = [["item", "Objeto"], ["coins", "Monedas"], ["text", "Texto"], ["choose", "A elegir"]];
const COIN_NAMES: Option[] = Object.keys(COINS).reverse().map((c) => [c, c] as const);
const CHOICES = Object.entries(CHOICE_KIND_LABELS) as Option[];
// Resultados de una búsqueda (el catálogo entero son más de mil objetos)
const SHOWN = 60;
const NONE_OWNED: ReadonlySet<string> = new Set();

const optionOf = (r: ItemRow): EntryOption => ({ ref: r.ref, name: r.name, nameEs: r.nameEs, bookName: r.bookName, srd52: false, data: null });

/* Opciones de equipo inicial: A, B… y en cada una objetos del catálogo, monedas, texto o algo que elige el jugador. */
export default function EquipmentField({ value, onChange, items }: {
  value: BackgroundFields["equipment"];
  onChange: (v: BackgroundFields["equipment"]) => void;
  /** Los que se pueden citar; `null` mientras se cargan. */
  items: ItemRow[] | null;
}) {
  const search = useCallback(async (q: string) => filterItemRows(items ?? [], q, NO_ITEM_FILTERS, NONE_OWNED).slice(0, SHOWN).map(optionOf), [items]);
  const current = (ref: Ref | null): EntryOption[] => {
    if (!ref) return [];
    const row = items?.find((r) => r.ref.book === ref.book && r.ref.key === ref.key);
    return [row ? optionOf(row) : { ref, name: bareName(ref.key), nameEs: null, bookName: "", srd52: false, data: null }];
  };
  const letter = (i: number) => String.fromCharCode(65 + i);
  return (
    <RowsField
      name="equipment" label="Opciones" hideLabel addLabel="Añadir opción" rowLabel={(i) => `la opción ${letter(i)}`} max={MAX_EQUIPMENT_OPTIONS}
      value={value} onChange={onChange} blank={() => ({ packs: [NEW_PACK] })}
    >
      {(option, setOption, i) => (
        <RowsField
          name={`equipment.${i}.packs`} label={`Opción ${letter(i)}`} addLabel="Añadir elemento" rowLabel={(j) => `el elemento ${j + 1} de la opción ${letter(i)}`} max={MAX_PACKS}
          value={option.packs} onChange={(packs) => setOption({ packs })} blank={() => NEW_PACK}
        >
          {(p, set, j) => <PackRow pack={p} set={set} name={`equipment.${i}.packs.${j}`} options={current(p.ref)} search={search} />}
        </RowsField>
      )}
    </RowsField>
  );
}

function PackRow({ pack: p, set, name, options, search }: {
  pack: PackField; set: (patch: Partial<PackField>) => void; name: string; options: EntryOption[]; search: (q: string) => Promise<EntryOption[]>;
}) {
  return (
    <div className="grid items-start gap-3 sm:grid-cols-[9rem_minmax(0,1fr)]">
      <SelectField name={`${name}.kind`} label="Tipo" value={p.kind} options={KINDS} onChange={(kind) => set({ ...NEW_PACK, kind: kind as PackField["kind"] })} />
      {p.kind === "item" && (
        <div className="grid items-start gap-3 sm:grid-cols-[minmax(0,1fr)_5.5rem]">
          <div className="min-w-0">
            <RuleSelect id={fieldId(`${name}.ref`)} label="Objeto" options={options} loadOptions={search} value={p.ref} onChange={(ref) => set({ ref, text: "" })} placeholder="Busca un objeto" />
            <FieldError name={`${name}.ref`} />
          </div>
          <NumberField name={`${name}.quantity`} label="Cantidad" min={1} max={999} value={p.quantity} onChange={(quantity) => set({ quantity })} />
        </div>
      )}
      {p.kind === "coins" && (
        <div className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-start gap-3">
          <TextField name={`${name}.price`} label="Cantidad" maxLength={12} value={p.price.amount} onChange={(amount) => set({ price: { ...p.price, amount } })} />
          <SelectField name={`${name}.coin`} label="Moneda" value={p.price.coin} options={COIN_NAMES} onChange={(coin) => set({ price: { ...p.price, coin } })} />
        </div>
      )}
      {p.kind === "text" && <TextField name={`${name}.text`} label="Texto" placeholder="Un recuerdo de tu familia" value={p.text} onChange={(text) => set({ text })} />}
      {p.kind === "choose" && (
        <SelectField
          name={`${name}.choose`} label="Qué se elige" empty="Elige una opción" value={p.choose.join("+")} onChange={(v) => set({ choose: v ? v.split("+") : [] })}
          options={p.choose.length > 1 ? [...CHOICES, [p.choose.join("+"), p.choose.map((k) => CHOICE_KIND_LABELS[k as ChoiceKind] ?? k).join(" o ")] as const] : CHOICES}
        />
      )}
    </div>
  );
}
