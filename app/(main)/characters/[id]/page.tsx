import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { TriangleAlert } from "lucide-react";
import { requireUser } from "@/lib/server/auth/currentUser";
import { loadCharacterFor } from "@/lib/server/characters/characterAccess";
import { loadSheetCampaign } from "@/lib/server/characters/queries";
import { system as rpgSystems } from "@/lib/utils/systems";
import { booksByIds } from "@/lib/server/catalog/books";
import { getEntries, listMasteryWeapons, listSheetSpells } from "@/lib/server/catalog/catalog";
import { loadBasicActions } from "@/lib/server/characters/basicActions";
import { isActionActive, isCoreAction, isEditableAction, shownActions, withActionEdit } from "@/lib/rules/dnd2024/sheet/basicActions";
import { parseBbcode, plainText } from "@/lib/utils/bbcode";
import type { BasicActionOption } from "@/app/components/characters/sheet/BasicActionsManager";
import { derive } from "@/lib/rules/dnd2024/derive";
import { BASIC_GROUPS, deriveActions, withSpellEntries } from "@/lib/rules/dnd2024/derive/actions";
import { spellRefs } from "@/lib/rules/dnd2024/derive/spells";
import { ACTION_TIME_LABELS } from "@/lib/rules/dnd2024/sheet/actionFilters";
import { actionIcon } from "@/lib/rules/dnd2024/sheet/actionIcons";
import { weaponProficient } from "@/lib/rules/dnd2024/derive/attacks";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import {
  currentMasteries, inInventory, isMasteryWeapon, masteryCount, masteryMeleeOnly, masterySource,
} from "@/lib/rules/dnd2024/levels/masteries";
import { parsePronouns, pronounsText } from "@/lib/rules/dnd2024/creation/names";
import { spellListOf } from "@/lib/rules/dnd2024/spells/spellcasting";
import { spellTableRows } from "@/lib/rules/dnd2024/spells/spellTable";
import { customOf } from "@/lib/rules/dnd2024/sheet/custom";
import { canEquip } from "@/lib/rules/dnd2024/sheet/itemUse";
import { itemActions } from "@/lib/rules/dnd2024/sheet/itemActions";
import { hitDicePools } from "@/lib/rules/dnd2024/sheet/rest";
import { statusOf } from "@/lib/rules/dnd2024/sheet/status";
import { shortRestRestores } from "@/lib/rules/dnd2024/spells/spellOps";
import { MASTERY_TEXTS, masteryName, sizeName, speciesLabel } from "@/lib/rules/dnd2024/sheet/labels";
import { canImprove, withBonus } from "@/lib/rules/dnd2024/sheet/itemBonus";
import { itemDetails, locationText, type ItemDetails } from "@/lib/rules/dnd2024/sheet/itemDetails";
import type { ActionData, BackgroundData, ItemData, Ref, SpeciesData } from "@/lib/rules/types";
import type { JoinableCampaign } from "@/app/components/characters/sheet/JoinCampaignDialog";
import SheetTabs from "@/app/components/characters/sheet/SheetTabs";
import { characterLine } from "@/lib/server/chat/panelData";
import { AssistantContextScope } from "@/app/components/assistant/AssistantProvider";
import { SheetPanel } from "@/app/components/characters/sheet/SheetTabContext";
import { SHEET_TABS, type SheetTab } from "@/app/components/characters/sheet/sheetTabsList";
import SheetLayout, { type SheetData } from "@/app/components/characters/sheet/SheetLayout";
import ActionsTab from "@/app/components/characters/sheet/ActionsTab";
import type { BasicActionInfo } from "@/app/components/characters/sheet/ActionsDialogs";
import BackgroundTab from "@/app/components/characters/sheet/BackgroundTab";
import NotesTab from "@/app/components/characters/sheet/NotesTab";
import FeaturesTab from "@/app/components/characters/sheet/FeaturesTab";
import EquipmentTab, { type ItemInfo } from "@/app/components/characters/sheet/EquipmentTab";
import MasteriesEditor, { type MasteryOption } from "@/app/components/characters/sheet/MasteriesEditor";
import SpellsTab from "@/app/components/characters/spells/SpellsTab";
import type { CharacterStatus } from "@/app/components/characters/sheet/StatusBadge";
import { characterImageUrl, characterPortraitUrl } from "@/lib/shared/defaultPortraits";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// Pestañas de todas las fichas; Conjuros, solo si el personaje tiene conjuros
const BASE_TABS: SheetTab[] = ["acciones", "inventario", "rasgos", "trasfondo"];

// Avisos al volver de una acción (`?saved=…`)
const NOTICES: Record<string, string> = {
  level: "Nivel guardado correctamente",
  "level-deleted": "Has vuelto al nivel anterior",
  creation: "Creación rehecha correctamente",
};

// Lectura compartida entre generateMetadata y la página (una sola carga por petición)
const loadForRead = cache((userId: string, id: string) => loadCharacterFor(userId, id, "read"));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const user = await requireUser(`/characters/${id}`);
  const found = await loadForRead(user.id, id);
  return { title: found?.character.name ?? "Personaje" };
}

export default async function CharacterPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const user = await requireUser(`/characters/${id}`);
  const found = await loadForRead(user.id, id);
  if (!found) notFound();
  const { character: c, sheet, entries } = found;
  const d = derive(sheet, entries);

  const pools = hitDicePools(sheet, entries);
  const custom = customOf(sheet);
  const isOwner = String(c.owner) === user.id;
  // Notas: siempre para el dueño; para los demás, solo si alguna tiene texto
  const hasNotes = [sheet.organizations, sheet.allies, sheet.enemies, sheet.notes].some((n) => n?.trim());
  const withNotes: SheetTab[] = isOwner || hasNotes ? ["notas"] : [];
  const tabs: SheetTab[] = [
    ...(d.hasSpells ? (["acciones", "conjuros", "inventario", "rasgos", "trasfondo"] as SheetTab[]) : BASE_TABS),
    ...withNotes,
  ];

  // Su campaña o, si no tiene y eres su dueño, las campañas a las que puedes unirlo («Unir a una campaña»)
  const sheetCampaign = await loadSheetCampaign(user.id, c, isOwner);
  const { campaign } = sheetCampaign;
  const joinable: JoinableCampaign[] = sheetCampaign.joinable;

  const species = speciesLabel(sheet.species.name, sheet.lineage?.name);
  const classes = d.classes.map((k) => `${k.name} ${k.level}`).join(" / ");
  const background = entries.get(refKey(sheet.background.ref)) ?? null;
  const featRef = (background?.data as BackgroundData | undefined)?.feat ?? sheet.background.feat;
  const feat = featRef ? (entries.get(refKey(featRef)) ?? null) : null;

  // Tamaño: el elegido o, si la especie solo tiene uno, ese
  const speciesSizes = (entries.get(refKey(sheet.species.ref))?.data as SpeciesData | undefined)?.size ?? [];
  const sizeId = sheet.speciesChoices.size ?? (speciesSizes.length === 1 ? speciesSizes[0] : null);
  const size = sizeId ? sizeName(sizeId) : "—";

  // Atribución del SRD si se usa contenido de un libro con esa licencia
  const usedBooks = [...new Set([...entries.values()].map((e) => e.ref.book))];
  const attributions = [...new Set((await booksByIds(usedBooks)).filter((b) => b.license === "srd" && b.attribution).map((b) => b.attribution))];

  // Datos del catálogo de cada línea del inventario: peso, si se puede equipar, lo que se busca y la capacidad de los
  // contenedores. Los objetos concretos que admite un contenedor («20 × Virote») se nombran con una consulta al catálogo
  const lineData = (ref: (typeof sheet.inventory.items)[number]["ref"]) =>
    ref ? (entries.get(refKey(ref))?.data as ItemData | undefined) : undefined;
  const admitted = sheet.inventory.items.flatMap((line) => lineData(line.ref)?.container?.items.map((i) => i.ref) ?? []);
  const admittedNames = new Map((await getEntries(admitted)).map((e) => [refKey(e.ref), e.nameEs ?? e.name]));
  const itemInfo: Record<string, ItemInfo> = {};
  const itemCards: Record<string, ItemDetails> = {};
  const itemDescriptions: Record<string, string> = {};
  const capacityTexts: Record<string, string | null> = {};
  const masteryKeys = new Set(currentMasteries(sheet).map((r) => r.key));
  for (const line of sheet.inventory.items) {
    const data = lineData(line.ref);
    const entry = line.ref ? entries.get(refKey(line.ref)) : undefined;
    const cap = data?.container;
    // Sin capacidad en peso, la de volumen o la de objetos concretos
    const capacityText = !cap || cap.weight !== null ? null : [
      ...(cap.volume !== null ? [`${cap.volume.toLocaleString("es-ES")} pies cúbicos`] : []),
      ...cap.items.map((i) => `${i.count} × ${admittedNames.get(refKey(i.ref)) ?? bareName(i.ref.key)}`),
    ].join(", ") || null;
    itemInfo[line.id] = {
      weight: data?.weight ?? line.weight ?? 0,
      equippable: line.ref ? canEquip(data, line.ref.key) : !!line.equipment,
      improvable: canImprove(data),
      nameEn: entry?.name ?? null,
      type: data?.type ?? null,
      rarity: (data && withBonus(data, line.bonus).rarity) ?? null,
      attunement: !!data?.attunement,
      properties: data?.weapon?.properties ?? [],
      value: data?.value ?? 0,
      container: cap ? { weight: cap.weight, text: capacityText, weightless: cap.weightless } : null,
    };
    capacityTexts[line.id] = capacityText;
    itemDescriptions[line.id] = entry?.descriptionEs || entry?.description || "";
  }
  // Fichas de objeto: con el ataque del personaje (armas equipadas), su competencia y su ubicación
  for (const line of sheet.inventory.items) {
    const data = lineData(line.ref);
    itemCards[line.id] = itemDetails(line, line.ref ? entries.get(refKey(line.ref)) : undefined, {
      capacityText: capacityTexts[line.id],
      location: locationText(line, sheet.inventory.items, itemInfo),
      attack: d.weaponCards[line.id],
      proficient: data?.weapon ? weaponProficient(data, [line.name, bareName(line.ref!.key)], d.weapons) : undefined,
      hasMastery: !!line.ref && masteryKeys.has(line.ref.key),
      bookName: line.ref ? entries.get(refKey(line.ref))?.bookName : undefined,
    });
  }

  // Maestrías con armas: las actuales y, para cambiarlas, las armas del inventario con maestría y competencia (del
  // Bárbaro, solo cuerpo a cuerpo)
  const allowedMasteries = masteryCount(sheet, entries);
  const masteryRefs = currentMasteries(sheet);
  const listedWeapons = allowedMasteries > 0 || masteryRefs.length > 0 ? await listMasteryWeapons(found.books) : [];
  // (un arma retirada de su libro ya no está en el listado, pero el personaje conserva su maestría)
  const retiredWeapons = masteryRefs.filter((r) => !listedWeapons.some((w) => refKey(w.ref) === refKey(r)))
    .flatMap((r) => entries.get(refKey(r)) ?? []);
  const masteryWeapons = [...listedWeapons, ...retiredWeapons];
  const masteryOption = (ref: Ref, w: (typeof masteryWeapons)[number] | undefined): MasteryOption => {
    const property = (w?.data as ItemData | null | undefined)?.weapon?.mastery;
    return {
      id: refKey(ref), name: w ? (w.nameEs ?? w.name) : bareName(ref.key), property: property ? masteryName(property) : "",
      text: property ? (MASTERY_TEXTS[property.toLowerCase()] ?? "") : "", source: masterySource(ref, sheet, entries),
    };
  };
  const masteryOptions = masteryWeapons
    .filter((w) => isMasteryWeapon(w.data as ItemData, masteryMeleeOnly(sheet, entries))
      && inInventory(w.ref, sheet.inventory.items)
      && weaponProficient(w.data as ItemData, [w.name, bareName(w.ref.key)], d.weapons))
    .map((w) => masteryOption(w.ref, w));
  const masteryCurrent = masteryRefs.map((r) => masteryOption(r, masteryWeapons.find((x) => refKey(x.ref) === refKey(r))));

  // Conjuros: los que ya tiene el personaje (en todas las pestañas: se imprimen) y la lista de cada clase lanzadora, sin
  // descripción; se filtra en el navegador. Las pestañas cambian en el navegador (`SheetTabContext`), así que las listas
  // vienen siempre
  const spellLists = Object.fromEntries(d.spells.blocks.map((b) => {
    const identifier = entries.get(refKey(b.class))?.identifier || undefined;
    return [refKey(b.class), { listId: spellListOf(b.class, identifier), iconId: identifier ?? bareName(b.class.key) }];
  }));
  // (con Secretos mágicos, también sus otras listas)
  const listIds = new Set([...Object.values(spellLists).map((l) => l.listId), ...d.spells.blocks.flatMap((b) => b.lists ?? [])]);
  const ownRefs = spellRefs(d.spells);
  const ownSpells = new Set(ownRefs.map(refKey));
  // Con las listas siempre: la pestaña Conjuros se abre en el navegador, sin volver al servidor
  const withLists = true;
  const spellOptions = d.hasSpells
    ? (await listSheetSpells(found.books, ownRefs))
      .filter((s) => ownSpells.has(refKey(s.ref)) || (withLists && s.data.classes.some((c) => listIds.has(c))))
    : [];

  // Acciones (spec de acciones §3-4): armas, conjuros utilizables, rasgos con activación y las acciones básicas de los
  // libros del personaje; el filtro va en `?filtro=`
  const { all: allBasics, rules: basicRules } = await loadBasicActions(found);
  const basicEntries = shownActions(allBasics, custom.basics, basicRules);
  const basicOptions: BasicActionOption[] = isOwner && !basicRules.restricted ? allBasics.map((e) => {
    const shown = withActionEdit(e, custom.basics);
    const key = refKey(e.ref);
    return {
      key,
      name: shown.nameEs ?? shown.name,
      book: e.bookName,
      group: BASIC_GROUPS[(e.data as ActionData).time] ?? "other",
      core: isCoreAction(e, basicRules),
      active: isActionActive(e, custom.basics, basicRules),
      editable: isEditableAction(e),
      edited: custom.basics.edits.some((x) => x.key === key) && isEditableAction(e),
      text: plainText(parseBbcode(shown.descriptionEs || shown.description)),
    };
  }) : [];
  // (los conjuros no están en `entries`: se toman del listado de la pestaña Conjuros)
  const spellEntries = withSpellEntries(entries, spellOptions);
  const actions = deriveActions({
    attacks: d.attacks, spells: d.spells, features: d.features, featureUses: d.featureUses, basics: basicEntries, entries: spellEntries, level: d.level,
  });
  const actionSpellKeys = new Set(actions.items.flatMap((i) => (i.kind === "spell" ? [refKey(i.ref)] : [])));
  const actionSpells = spellOptions.filter((s) => actionSpellKeys.has(refKey(s.ref)));
  const basics: BasicActionInfo[] = basicEntries.map((e) => ({
    key: refKey(e.ref),
    name: e.nameEs ?? e.name,
    icon: actionIcon(e.ref.key),
    time: ACTION_TIME_LABELS[(e.data as ActionData).time] ?? "",
    description: e.descriptionEs || e.description,
  }));

  // Franja superior y cajas de la ficha: solo los valores que muestran (son componentes de cliente)
  const sheetData: SheetData = {
    abilities: d.abilities, proficiencyBonus: d.proficiencyBonus, hp: d.hp, ac: d.ac, armorWarning: d.armorWarning,
    initiative: d.initiative, speed: d.speed, darkvision: d.darkvision, saves: d.saves, skills: d.skills, armor: d.armor,
    weapons: d.weapons, tools: d.tools, languages: d.languages, breakdowns: d.breakdowns, defenses: d.defenses,
  };

  // Vista con la que se abre la ficha: lo que traiga la dirección (un enlace antiguo con `?tab=`, la ficha de un conjuro)
  // menos el aviso de guardado. Después vive en memoria y la dirección queda en `/characters/{id}`
  const initialView = new URLSearchParams(
    Object.entries(query).flatMap(([k, v]) => (k === "saved" || v === undefined ? [] : (Array.isArray(v) ? v : [v]).map((x) => [k, x]))),
  ).toString();
  // Las pestañas inactivas se ocultan en pantalla (`SheetPanel`), pero se imprimen todas seguidas
  const panel = (t: SheetTab) => ({
    id: `panel-${t}`,
    // Margen de desplazamiento: la barra de pestañas fija (≈ 46 px) no tapa el control que recibe el foco con el teclado
    className: "rounded-xl border border-line bg-panel p-3 sm:p-4 print:border-0 print:p-0 [&_a]:scroll-mt-14 [&_button]:scroll-mt-14 [&_input]:scroll-mt-14 [&_select]:scroll-mt-14 [&_textarea]:scroll-mt-14",
  });
  const panelTitle = (t: SheetTab) => (
    <h2 className="sr-only print:not-sr-only print:mb-4 print:mt-8 print:font-heading print:text-2xl print:font-bold">
      {SHEET_TABS.find((x) => x.id === t)?.label}
    </h2>
  );

  return (
    <div className="mx-auto max-w-app px-4 py-8 sm:px-5 xl:max-w-operate">
      {/* Asistente en modo personaje (el servidor comprueba el acceso con el id) */}
      <AssistantContextScope
        scope={{
          mode: "character", stage: "sheet", characterId: id, systemId: c.systemId, title: c.name,
          summary: characterLine(c.sheet), ...(characterPortraitUrl(c) ? { portraitUrl: characterPortraitUrl(c)! } : {}),
          ...(campaign && !campaign.pending ? { campaign: { id: campaign.id, name: campaign.name } } : {}),
        }}
      />
      {d.missing.length > 0 && (
        <p role="status" className="mb-6 flex items-start gap-2 rounded-md border border-line bg-surface p-3 text-sm text-muted">
          <TriangleAlert size={16} className="mt-0.5 shrink-0 text-brand-soft" aria-hidden="true" />
          <span>Contenido no disponible: {d.missing.join(", ")}. Se muestra el nombre guardado.</span>
        </p>
      )}

      {/* Franja superior, cajas y panel de pestañas (spec §4); el editor de PG se monta de nuevo cuando cambian los PG
          (descansos, borrar un nivel) */}
      <SheetLayout
        d={sheetData}
        headerKey={String(query.saved ?? "")}
        header={{
          id,
          name: c.name,
          pronouns: pronounsText(parsePronouns(((c.pronouns ?? []) as string[]).join(",")) ?? []),
          portraitUrl: characterPortraitUrl(c),
          status: (c.status ?? "active") as CharacterStatus,
          classes,
          species,
          background: background ? (background.nameEs ?? background.name) : sheet.background.name,
          xp: sheet.xp ?? 0,
          level: d.level,
          campaign,
          isOwner,
          joinable,
          systemName: rpgSystems.find((r) => r.id === c.systemId)?.name ?? c.systemId,
          notice: query.saved ? (NOTICES[String(query.saved)] ?? "Cambios guardados") : null,
          backHref: isOwner || !campaign ? "/characters" : `/campaigns/${campaign.id}/characters`,
        }}
        recoversOther={shortRestRestores(d.spells)}
        featureUses={d.featureUses}
        customConditions={custom.conditions}
        characterId={id}
        isOwner={isOwner}
        pools={pools}
        status={statusOf(sheet)}
        version={new Date(c.updatedAt ?? 0).getTime()}
        // Con `key`: SheetLayout pinta este elemento junto a sus hijos y React comprueba los que le llegan de la página
        availableTabs={tabs}
        initialView={initialView}
        tabs={<SheetTabs key="tabs" tabs={tabs} />}
      >
        <SheetPanel tab="acciones" {...panel("acciones")}>
          {panelTitle("acciones")}
          <ActionsTab
            characterId={id}
            isOwner={isOwner}
            summary={actions}
            entries={entries}
            spells={actionSpells}
            basics={basics}
            basicOptions={basicOptions}
            itemCards={itemCards}
            itemDescriptions={itemDescriptions}
            custom={custom}
            itemActions={itemActions(sheet.inventory.items, entries)}
            effects={d.effects}
            mastery={(
              <MasteriesEditor
                key={d.level}
                characterId={id}
                isOwner={isOwner}
                allowed={allowedMasteries}
                current={masteryCurrent}
                options={masteryOptions}
              />
            )}
          />
        </SheetPanel>
        <SheetPanel tab="trasfondo" {...panel("trasfondo")}>
          {panelTitle("trasfondo")}
          <BackgroundTab
            characterId={id}
            isOwner={isOwner}
            size={size}
            pronouns={(c.pronouns ?? []) as string[]}
            sheet={sheet}
            backstory={c.backstory ?? ""}
            imageUrl={characterImageUrl(c)}
            background={background}
            feat={feat}
          />
        </SheetPanel>
        {withNotes.length > 0 && (
          <SheetPanel tab="notas" {...panel("notas")}>
            {panelTitle("notas")}
            <NotesTab characterId={id} isOwner={isOwner} sheet={sheet} notes={custom.notes} />
          </SheetPanel>
        )}
        <SheetPanel tab="rasgos" {...panel("rasgos")}>
          {panelTitle("rasgos")}
          <FeaturesTab
            groups={d.features} entries={entries}
            featureUses={d.featureUses} characterId={id} isOwner={isOwner} custom={custom}
          />
        </SheetPanel>
        <SheetPanel tab="inventario" {...panel("inventario")}>
          {panelTitle("inventario")}
          <EquipmentTab
            characterId={id}
            isOwner={isOwner}
            inventory={sheet.inventory}
            info={itemInfo}
            capacity={d.weight.capacity}
            armorWarning={d.armorWarning}
            details={itemCards}
            descriptions={itemDescriptions}
            custom={custom}
          />
        </SheetPanel>

        {d.hasSpells && (
          <SheetPanel tab="conjuros" {...panel("conjuros")}>
            {panelTitle("conjuros")}
            {/* Al borrar un nivel desde la ficha se monta de nuevo con los conjuros recortados */}
            <SpellsTab
              key={d.level}
              characterId={id}
              isOwner={isOwner}
              initial={d.spells}
              lists={spellLists}
              spells={spellOptions}
              rows={spellTableRows(d.spells, spellEntries, { level: d.level, listsOf: (b) => [spellLists[refKey(b.class)]?.listId ?? "", ...(b.lists ?? [])] })}
              custom={custom}
              query={query}
              proficiencyBonus={d.proficiencyBonus}
            />
          </SheetPanel>
        )}
      </SheetLayout>

      {attributions.map((a) => (
        <p key={a} className="mt-6 text-xs text-muted">{a}</p>
      ))}
    </div>
  );
}
