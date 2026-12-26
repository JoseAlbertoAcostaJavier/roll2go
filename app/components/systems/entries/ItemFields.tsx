"use client";

import {
  ABILITY_NAMES, CONDITION_NAMES, DAMAGE_CODE_NAMES, DAMAGE_TYPE_NAMES, itemTypeName, MASTERY_NAMES, RARITY_NAMES, WEAPON_CATEGORY_NAMES, WEAPON_PROPERTY_NAMES,
} from "@/lib/rules/dnd2024/sheet/labels";
import {
  armorDex, COINS, DEFENSE_IDS, hasRange, ITEM_BONUS_IDS, ITEM_TYPES, NEW_ARMOR, NEW_WEAPON, type ItemFields as Fields, type ItemShape,
} from "@/lib/rules/entries/itemForm";
import { ABILITIES } from "@/lib/rules/types";
import { labelClass } from "@/app/components/ui/formStyles";
import { CheckField, ChipsField, ChoiceField, DistanceField, NumberField, Row, Section, SelectField, TextField, type Option } from "./FormParts";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const sorted = (o: Record<string, string>): Option[] => Object.entries(o).map(([id, name]) => [id, capital(name)] as const).sort((a, b) => a[1].localeCompare(b[1], "es"));
const SHAPES: Option[] = [["weapon", "Arma"], ["armor", "Armadura"], ["gear", "Equipo"]];
const typeOptions = (shape: ItemShape): Option[] => ITEM_TYPES[shape].map((t) => [t, t === "OTH" ? "Objeto maravilloso u otro" : itemTypeName(t)] as const);
const COIN_NAMES: Option[] = Object.keys(COINS).reverse().map((c) => [c, c] as const);
const RARITIES = Object.entries(RARITY_NAMES) as Option[];
const CATEGORIES = Object.entries(WEAPON_CATEGORY_NAMES) as Option[];
const DAMAGE_CODES = sorted(DAMAGE_CODE_NAMES);
const PROPERTIES = sorted(WEAPON_PROPERTY_NAMES);
const MASTERIES = sorted(MASTERY_NAMES);
const DEX: Option[] = [["full", "Entera"], ["max2", "Hasta +2"], ["none", "No se suma"]];
const BONUSES: Record<(typeof ITEM_BONUS_IDS)[number], string> = {
  ac: "CA", saves: "Salvaciones", attack: "Ataque con él", damage: "Daño con él", spellAttack: "Ataque de conjuro", spellDc: "CD de conjuros",
};
const DEFENSES: Record<(typeof DEFENSE_IDS)[number], string> = {
  resist: "Resistencias", immune: "Inmunidades", vulnerable: "Vulnerabilidades", conditionImmune: "Inmune a estados",
};
const DAMAGE = sorted(DAMAGE_TYPE_NAMES);
const CONDITIONS = sorted(CONDITION_NAMES);
/** La opción guardada que no está en la lista (de una importación) sale como una más. */
const withCurrent = (options: Option[], value: string): Option[] => (!value || options.some(([v]) => v === value) ? options : [...options, [value, value]]);

export default function ItemFields({ fields: f, set }: { fields: Fields; set: (patch: Partial<Fields>) => void }) {
  const { price, weapon: w, armor: a, protects } = f;
  const setWeapon = (patch: Partial<NonNullable<Fields["weapon"]>>) => set({ weapon: { ...(w ?? NEW_WEAPON), ...patch } });
  const setArmor = (patch: Partial<NonNullable<Fields["armor"]>>) => set({ armor: { ...(a ?? NEW_ARMOR), ...patch } });
  // Lo escrito en las otras pestañas se conserva hasta guardar
  function setShape(shape: ItemShape) {
    const type = ITEM_TYPES[shape][0];
    set({ shape, type, ...(shape === "weapon" && !w ? { weapon: NEW_WEAPON } : {}), ...(shape === "armor" ? { armor: { ...(a ?? NEW_ARMOR), dex: armorDex(type) } } : {}) });
  }
  function setType(type: string) {
    set({ type, ...(f.shape === "armor" ? { armor: { ...(a ?? NEW_ARMOR), dex: armorDex(type) } } : {}) });
  }

  return (
    <>
      <Section title="Lo básico">
        <ChoiceField name="shape" label="Qué es" value={f.shape} options={SHAPES} onChange={(v) => setShape(v as ItemShape)} />
        <Row>
          <SelectField name="type" label="Tipo" value={f.type} options={withCurrent(typeOptions(f.shape), f.type)} onChange={setType} />
          <SelectField name="rarity" label="Rareza" value={f.rarity} options={withCurrent(RARITIES, f.rarity)} empty="No es mágico" onChange={(rarity) => set({ rarity })} />
          <TextField name="weight" label="Peso (lb)" maxLength={12} value={f.weight} onChange={(weight) => set({ weight })} />
        </Row>
        <Row>
          <TextField name="price.amount" label="Precio" maxLength={12} value={price.amount} onChange={(amount) => set({ price: { ...price, amount } })} />
          <SelectField name="price.coin" label="Moneda" value={price.coin} options={COIN_NAMES} onChange={(coin) => set({ price: { ...price, coin } })} />
        </Row>
        <div className="flex flex-wrap gap-x-6">
          <CheckField name="attunement" label="Requiere sintonización" checked={f.attunement} onChange={(attunement) => set({ attunement })} />
          {f.shape === "gear" && (
            <CheckField name="wearable" label="Se lleva puesto o en la mano" checked={f.wearable} onChange={(wearable) => set({ wearable })} hint="Para poder equiparlo en la ficha." />
          )}
        </div>
      </Section>

      {f.shape === "weapon" && w && (
        <Section title="Arma">
          <Row>
            <SelectField name="weapon.category" label="Categoría" value={w.category} options={withCurrent(CATEGORIES, w.category)} {...(w.category ? {} : { empty: "Elige una" })} onChange={(category) => setWeapon({ category })} />
            <TextField name="weapon.damage" label="Daño" placeholder="1d8" maxLength={60} value={w.damage} onChange={(damage) => setWeapon({ damage })} />
            <SelectField name="weapon.damageType" label="Tipo de daño" value={w.damageType} options={withCurrent(DAMAGE_CODES, w.damageType)} empty="Elige un tipo" onChange={(damageType) => setWeapon({ damageType })} />
          </Row>
          <ChipsField name="weapon.properties" label="Propiedades" value={w.properties} options={PROPERTIES} onChange={(properties) => setWeapon({ properties })} />
          <Row>
            <SelectField name="weapon.mastery" label="Maestría" value={w.mastery} options={withCurrent(MASTERIES, w.mastery)} empty="Ninguna" onChange={(mastery) => setWeapon({ mastery })} />
            {hasRange(f.type, w.properties) && (
              <>
                <DistanceField name="weapon.normal" label="Alcance normal" value={w.normal ?? NaN} onChange={(v) => setWeapon({ normal: Number.isNaN(v) ? null : v })} />
                <DistanceField name="weapon.long" label="Alcance largo" value={w.long ?? NaN} onChange={(v) => setWeapon({ long: Number.isNaN(v) ? null : v })} />
              </>
            )}
          </Row>
          <CheckField name="protects" label="También protege, como un escudo" checked={!!protects} onChange={(on) => set({ protects: on ? { ac: 2 } : null })} />
          {protects && <Row><NumberField name="protects.ac" label="CA que suma" min={0} max={30} value={protects.ac} onChange={(ac) => set({ protects: { ac } })} /></Row>}
        </Section>
      )}

      {f.shape === "armor" && a && (
        <Section title="Armadura">
          <Row>
            <NumberField name="armor.ac" label={f.type === "S" ? "CA que suma" : "CA"} min={0} max={30} value={a.ac} onChange={(ac) => setArmor({ ac })} />
            {f.type !== "S" && <SelectField name="armor.dex" label="Destreza" value={a.dex} options={DEX} {...(a.dex ? {} : { empty: "La que tenía" })} onChange={(dex) => setArmor({ dex })} />}
          </Row>
          <CheckField name="armor.stealth" label="Da desventaja en Sigilo" checked={a.stealth} onChange={(stealth) => setArmor({ stealth })} />
        </Section>
      )}

      <Section title="Efectos">
        <p className="text-sm text-muted">Los aplica la ficha mientras el objeto está equipado o sintonizado. Lo demás se escribe en la descripción: si pones «tiene 3 cargas», la ficha las cuenta.</p>
        <fieldset className="min-w-0">
          <legend className={labelClass}>Bonificadores</legend>
          <Row>
            {ITEM_BONUS_IDS.map((id) => (
              <NumberField key={id} name={`bonuses.${id}`} label={BONUSES[id]} min={-10} max={10} value={f.bonuses[id]} onChange={(v) => set({ bonuses: { ...f.bonuses, [id]: v } })} />
            ))}
          </Row>
        </fieldset>
        {([["setScores", "Fija la característica en", 1, 30], ["addScores", "Suma a la característica", -10, 10]] as const).map(([field, label, min, max]) => (
          <fieldset key={field} className="min-w-0">
            <legend className={labelClass}>{label}</legend>
            <Row>
              {ABILITIES.map((ab) => (
                <NumberField key={ab} name={`${field}.${ab}`} label={ABILITY_NAMES[ab]} min={min} max={max} value={f[field][ab] ?? NaN} onChange={(v) => set({ [field]: { ...f[field], [ab]: Number.isNaN(v) ? null : v } })} />
              ))}
            </Row>
          </fieldset>
        ))}
        <Row><DistanceField name="walk" label="Fija la velocidad en" value={f.walk ?? NaN} onChange={(v) => set({ walk: Number.isNaN(v) ? null : v })} /></Row>
        {DEFENSE_IDS.map((id) => (
          <ChipsField key={id} name={`defenses.${id}`} label={DEFENSES[id]} value={f.defenses[id]} options={id === "conditionImmune" ? CONDITIONS : DAMAGE} onChange={(v) => set({ defenses: { ...f.defenses, [id]: v } })} />
        ))}
      </Section>
    </>
  );
}
