import { Star } from "lucide-react";
import { Fragment, type ReactNode } from "react";
import type { CatalogEntry, SpellOption } from "@/lib/rules/catalog/types";
import type { ActionsSummary } from "@/lib/rules/dnd2024/derive/actions";
import type { EffectRow } from "@/lib/rules/dnd2024/derive/effects";
import { ACTION_FILTERS, actionSections, sectionVisibility, type ActionFilter, type ActionSection } from "@/lib/rules/dnd2024/sheet/actionFilters";
import type { SheetCustom } from "@/lib/rules/dnd2024/sheet/custom";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { ItemAction } from "@/lib/rules/dnd2024/sheet/itemActions";
import type { ItemDetails } from "@/lib/rules/dnd2024/sheet/itemDetails";
import { DAMAGE_TYPE_NAMES, fmtMod } from "@/lib/rules/dnd2024/sheet/labels";
import { iconSrc } from "@/lib/utils/icons";
import MaskIcon from "@/app/components/ui/MaskIcon";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import ActionsDialogs, { BasicActionButton, FeatureButton, ItemButton, SpellLink, type BasicActionInfo, type FeatureInfo } from "./ActionsDialogs";
import BasicActionsManager, { type BasicActionOption } from "./BasicActionsManager";
import EffectsSection from "./EffectsSection";
import ItemCounterControl from "./ItemCounterControl";
import FeatureUsesControl from "./FeatureUsesControl";
import OrderedSection, { type OrderedRow } from "./OrderedSection";
import PanelSearch from "./PanelSearch";
import ShowSelect from "./ShowSelect";
import { d20Expr, diceIn } from "@/lib/utils/diceText";
import { RollButton } from "./rolls";
import { plainText } from "./statUi";
import { Dist } from "@/app/components/ui/DistanceUnit";

type Props = {
  characterId: string;
  /** Solo el dueño marca los usos de los rasgos. */
  isOwner: boolean;
  summary: ActionsSummary;
  /** Catálogo del personaje: descripción de los rasgos. */
  entries: Map<string, CatalogEntry>;
  /** Conjuros de las filas (cabecera de su ficha mientras llega la descripción). */
  spells: SpellOption[];
  basics: BasicActionInfo[];
  /** Acciones del gestor del engranaje; vacío si no se pueden elegir (no es el dueño, o manda la campaña). */
  basicOptions: BasicActionOption[];
  /** Fichas y descripciones de las líneas del inventario, para abrir la de cada arma. */
  itemCards: Record<string, ItemDetails>;
  itemDescriptions: Record<string, string>;
  custom: SheetCustom;
  /** Acciones que dan los objetos del inventario. */
  itemActions: ItemAction[];
  effects: EffectRow[];
  /** Sección de maestrías, tras los ataques. */
  mastery?: ReactNode;
};

const SPELL_ICON = iconSrc("action", "cast-spell");
// Icono de la escuela del conjuro (blanco, como los demás); sin él, el genérico
const schoolIcon = (school: string) => iconSrc("darkSchool", school) ?? SPELL_ICON;

// Columnas de los ataques: nombre | alcance | golpe | daño (también en la barra de la sección)
// En móvil: alcance (al menos 4,5rem, para que no se parta letra a letra), golpe y daño (hasta 11rem: el daño a dos
// manos pasa a dos líneas dentro de su ficha en vez de aplastar el alcance)
const ATTACK_GRID = "grid grid-cols-[minmax(4.5rem,1fr)_auto_minmax(0,11rem)] items-center gap-x-3 gap-y-0.5 px-3 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_6.5rem_5.5rem_9rem]";
const DETAIL_GRID = "grid gap-x-4 gap-y-1 px-3 py-2.5 text-sm sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)]";
// Dos líneas: el texto completo está en la ficha de la acción, del rasgo o del objeto
const details = "line-clamp-2 min-w-0 self-start text-muted";
// Golpe que se tira en rojo brasa, como el daño (el dado); una CD (no se tira) en el color del texto
const hitClass = "font-heading font-bold";
const damageClass = "flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1 font-semibold text-brand-soft";

const GROUP_TITLES = { action: "Acciones", bonus: "Acciones adicionales", reaction: "Reacciones", other: "Otras" } as const;
type Group = keyof typeof GROUP_TITLES;

function HitCell({ name, hit }: { name: string; hit: string }) {
  return /^[+-]\d+$/.test(hit)
    ? <RollButton label={`${name}: ataque`} expr={d20Expr(Number(hit))} d20 kind="attack" className={`${hitClass} text-brand-soft`}>{hit}</RollButton>
    : <span className={`${hitClass} ${hit ? "text-fg" : "font-normal text-muted"}`}>{hit || "—"}</span>;
}

function DamageCell({ name, damage, healing = false, children }: { name: string; damage: string; healing?: boolean; children?: ReactNode }) {
  const expr = diceIn(damage);
  return (
    <span className={`${damageClass} ${healing ? "text-success!" : ""}`}>
      {expr ? <RollButton label={`${name}: ${healing ? "curación" : "daño"}`} expr={expr}>{damage}</RollButton> : damage}
      {children}
    </span>
  );
}

// Pestaña Combate: los ataques y, por lo que cuesta usarlos, los conjuros, rasgos y acciones. Todo sale en el documento: el
// filtro y el buscador solo deciden qué se ve en pantalla, la hoja impresa sale completa.
export default function ActionsTab({ characterId, isOwner, summary, entries, spells, basics, basicOptions, itemCards, itemDescriptions, custom, itemActions, effects, mastery }: Props) {
  const sections = actionSections(summary, "todo");
  const features: FeatureInfo[] = sections.flatMap((s) => s.features).map((f) => {
    const e = entries.get(refKey(f.ref));
    // Una especie con varios contadores repite el ref: la clave de cada uno es la de su contador
    return { key: f.uses?.key ?? refKey(f.ref), name: f.name, source: f.source, description: e ? e.descriptionEs || e.description : "" };
  });

  const common = { custom, characterId, isOwner };

  // Ataques: armas, conjuros con tirada y los añadidos a mano
  const attackRows: OrderedRow[] = [
    ...sections.flatMap((s) => s.attacks.map((r): OrderedRow => {
      if (r.kind === "attack") {
        const a = r.attack;
        return {
          key: `attack:${a.lineId ?? a.name}:${a.variant ?? ""}`,
          label: a.name,
          node: (
            <div className={ATTACK_GRID}>
              <div className="col-span-3 min-w-0 sm:col-span-1">
                <span className="flex items-center gap-2 font-semibold text-fg">
                  <span className="relative inline-flex shrink-0">
                    <MaskIcon src={iconSrc("weaponType", a.kind)} size={16} label={a.kind === "ranged" ? "A distancia" : "Cuerpo a cuerpo"} className="text-muted" />
                    {a.mastery && <Star size={9} role="img" aria-label={`Maestría: ${a.mastery}`} className="absolute -right-1 -top-1 fill-brand-soft text-brand-soft" />}
                  </span>
                  {a.lineId ? <ItemButton lineId={a.lineId} name={a.name} /> : <span>{a.name}</span>}
                </span>
                <span className="block text-xs text-muted"><Dist>{[a.kind === "ranged" ? "A distancia" : "Cuerpo a cuerpo", a.notes].filter(Boolean).join(" · ")}</Dist></span>
              </div>
              <span className="text-muted"><Dist>{a.range}</Dist></span>
              <HitCell name={a.name} hit={fmtMod(a.bonus)} />
              <DamageCell name={a.name} damage={a.damage}>
                <MaskIcon src={iconSrc("damageType", a.damageTypeId)} size={16} className="text-brand-soft" />
              </DamageCell>
            </div>
          ),
        };
      }
      return {
        key: `spell:${refKey(r.ref)}`,
        label: r.name,
        node: (
          <div className={ATTACK_GRID}>
            <div className="col-span-3 min-w-0 sm:col-span-1">
              <span className="flex items-center gap-2 font-semibold text-fg">
                <MaskIcon src={schoolIcon(r.school)} size={16} label="Conjuro" className="text-muted" />
                <SpellLink spellRef={r.ref} name={r.name} />
              </span>
              <span className="block text-xs text-muted"><Dist>{[r.subtitle, r.notes].filter(Boolean).join(" · ")}</Dist></span>
            </div>
            <span className="text-muted"><Dist>{r.range}</Dist></span>
            <HitCell name={r.name} hit={r.hit ?? ""} />
            {r.damage ? (
              <DamageCell name={r.name} damage={r.damage} healing={!!r.healing}>
                {r.healing ? <span className="text-xs font-normal text-success">Curación</span> : (
                  <MaskIcon src={iconSrc("damageType", r.damageTypeId)} size={16} label={r.damageTypeId ? DAMAGE_TYPE_NAMES[r.damageTypeId] : undefined} className="text-brand-soft" />
                )}
              </DamageCell>
            ) : <span className="text-muted">—</span>}
          </div>
        ),
      };
    })),
    ...custom.items.flatMap((c): OrderedRow[] => (c.kind !== "attack" ? [] : [{
      key: `custom:${c.id}`,
      customId: c.id,
      label: c.name,
      node: (
        <div className={ATTACK_GRID}>
          <div className="col-span-3 min-w-0 sm:col-span-1">
            <span className="block font-semibold text-fg">{c.name}</span>
            <span className="block text-xs text-muted">{c.notes || "Personalizado"}</span>
          </div>
          <span className="text-muted"><Dist>{c.range || "—"}</Dist></span>
          <HitCell name={c.name} hit={c.hit} />
          {c.damage ? <DamageCell name={c.name} damage={c.damage} /> : <span className="text-muted">—</span>}
        </div>
      ),
    }])),
  ];

  // Las acciones básicas (Atacar, Ayudar…) van juntas en la fila «Acciones en combate», como en Roll20: cada nombre abre su panel
  const combatActionsRow = (s: ActionSection | undefined): OrderedRow[] => {
    const list = s?.basics ?? [];
    if (list.length === 0) return [];
    return [{
      key: "basics:action",
      label: "Acciones en combate",
      search: `Acciones en combate ${list.map((b) => b.name).join(" ")}`,
      node: (
        <div className={DETAIL_GRID}>
          <span className="py-0.5 font-semibold text-fg">Acciones en combate</span>
          <p className="min-w-0 text-muted">
            {list.map((b, i) => (
              <Fragment key={refKey(b.ref)}>
                {i > 0 && ", "}
                <BasicActionButton actionKey={refKey(b.ref)} name={b.name} />
              </Fragment>
            ))}
          </p>
        </div>
      ),
    }];
  };

  // Las de los demás grupos (reacciones) y los objetos que se usan, cada una en su fila
  const basicRows = (s: ActionSection | undefined): OrderedRow[] => (s?.basics ?? []).map((b) => {
    const key = refKey(b.ref);
    return {
      key: `basic:${key}`,
      label: b.name,
      node: (
        <div className={DETAIL_GRID}>
          <span className="flex min-w-0 items-center gap-2">
            <MaskIcon src={b.icon} size={16} className="shrink-0 text-muted" />
            <BasicActionButton actionKey={key} name={b.name} />
          </span>
          <p className={details}><Dist>{plainText(basics.find((x) => x.key === key)?.description ?? "")}</Dist></p>
        </div>
      ),
    };
  });

  const itemRows = (group: Group): OrderedRow[] => itemActions.filter((a) => a.group === group).map((a) => ({
    key: a.key,
    label: a.name,
    search: `${a.name} ${a.details}`,
    node: (
      <div className={DETAIL_GRID}>
        <div className="min-w-0">
          <ItemButton lineId={a.lineId} name={a.name} />
          {a.healing && (
            <span className="ml-2 font-heading font-bold text-success">
              <RollButton label={`${a.name}: curación`} expr={a.healing}>{a.healing}</RollButton>
            </span>
          )}
          {a.counter && <ItemCounterControl characterId={characterId} lineId={a.lineId} name={a.name} counter={a.counter} isOwner={isOwner} />}
        </div>
        <p className={details}><Dist>{a.details}</Dist></p>
      </div>
    ),
  }));

  const groupRows = (group: Group, s: ActionSection | undefined): OrderedRow[] => [
    ...(s?.spells ?? []).map((sp): OrderedRow => ({
      key: `spell:${refKey(sp.ref)}`,
      label: sp.name,
      node: (
        <div className={DETAIL_GRID}>
          <span className="flex min-w-0 items-center gap-2 font-semibold text-fg">
            <MaskIcon src={schoolIcon(sp.school)} size={16} label="Conjuro" className="text-muted" />
            <SpellLink spellRef={sp.ref} name={sp.name} />
          </span>
          <span className="text-muted"><Dist>{[sp.subtitle, sp.range, sp.notes].filter(Boolean).join(" · ")}</Dist></span>
        </div>
      ),
    })),
    ...(s?.features ?? []).map((f): OrderedRow => {
      const e = entries.get(refKey(f.ref));
      return {
        key: `feature:${f.uses?.key ?? refKey(f.ref)}`,
        label: f.name,
        node: (
          <div className={DETAIL_GRID}>
            <div className="min-w-0">
              <FeatureButton featureKey={f.uses?.key ?? refKey(f.ref)} name={f.name} />
              {e && !e.nameEs && <UntranslatedTag className="ml-2" />}
              {f.special && <span className="ml-2 text-muted">(Especial)</span>}
              <span className="block text-xs text-muted">{f.source}</span>
              {f.uses && <FeatureUsesControl characterId={characterId} use={f.uses} isOwner={isOwner} className="mt-1.5" />}
            </div>
            <p className={`${details} print:hidden`}>{e ? plainText(e.descriptionEs || e.description) : ""}</p>
          </div>
        ),
      };
    }),
    ...itemRows(group),
    ...(group === "action" ? combatActionsRow(s) : basicRows(s)),
    ...custom.items.flatMap((c): OrderedRow[] => (c.kind !== "action" || c.group !== group ? [] : [{
      key: `custom:${c.id}`,
      customId: c.id,
      label: c.name,
      node: (
        <div className={DETAIL_GRID}>
          <span className="font-semibold text-fg">{c.name}</span>
          <p className="min-w-0 whitespace-pre-wrap text-muted">{c.details}</p>
        </div>
      ),
    }])),
  ];

  // Un grupo se ve con «Todo» o con su filtro; con «Ataques», solo la sección de ataques
  // Con qué valores de «Mostrar» se ve cada bloque: el servidor los calcula todos y el navegador elige al momento
  const filterIds = ACTION_FILTERS.map((f) => f.id);
  const attacksShownWith = (f: ActionFilter) => f === "todo" || f === "ataques"
    || sections.some((s) => s.group === f && sectionVisibility(s, f).attacks);
  const attacksFor = { param: "filtro", values: filterIds.filter(attacksShownWith), known: filterIds };
  const groupFor = (g: Group) => ({ param: "filtro", values: ["todo", g], known: filterIds });
  return (
    <ActionsDialogs characterId={characterId} spells={spells} basics={basics} features={features} itemCards={itemCards} itemDescriptions={itemDescriptions}>
      <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2 print:hidden">
        <PanelSearch label="Buscar en combate" />
        <ShowSelect
          label="Mostrar en combate"
          param="filtro"
          options={ACTION_FILTERS.map((f) => ({ id: f.id, label: f.label }))}
        />
      </div>
      <div className="space-y-5">
        <OrderedSection
          {...common}
          id="combate:ataques"
          title="Ataques"
          className="animate-rise"
          showFor={attacksFor}
          extra={<>Por acción: <span className="font-heading font-bold text-fg">{summary.attacksPerAction}</span></>}
          columns={(
            <span className="hidden gap-3 sm:flex">
              <span className="w-[6.5rem]">Alcance</span><span className="w-[5.5rem]">Golpe/CD</span><span className="w-[9rem]">Daño</span>
            </span>
          )}
          rows={attackRows}
          add={{ kind: "attack" }}
          empty="Sin ataques."
        />
        {mastery}
        <EffectsSection characterId={characterId} isOwner={isOwner} rows={effects} showFor={{ param: "filtro", values: ["todo", "efectos"], known: filterIds }} />
        {(Object.keys(GROUP_TITLES) as Group[]).map((g) => (
          <OrderedSection
            {...common}
            key={g}
            id={`combate:${g}`}
            title={GROUP_TITLES[g]}
            className="animate-rise"
            showFor={groupFor(g)}
            columns={(
              <>
                <span className="hidden sm:inline">Detalles</span>
                {basicOptions.some((o) => o.group === g) && (
                  <BasicActionsManager characterId={characterId} title={`${GROUP_TITLES[g]} en combate`} options={basicOptions.filter((o) => o.group === g)} />
                )}
              </>
            )}
            rows={groupRows(g, sections.find((s) => s.group === g))}
            add={{ kind: "action", group: g }}
            empty={`Sin ${GROUP_TITLES[g].toLowerCase()}.`}
          />
        ))}
      </div>
    </ActionsDialogs>
  );
}
