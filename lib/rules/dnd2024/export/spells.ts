// Conjuros del personaje para FoundryVTT: de dónde vienen, cómo se lanzan y si están preparados. Funciones puras.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Derived } from "@/lib/rules/dnd2024/derive";
import { innateKey, innateMax, SPELL_MASTERY_ORIGIN, type CasterBlock } from "@/lib/rules/dnd2024/derive/spells";
import { recoversOnShortRest } from "@/lib/rules/dnd2024/spells/spellOps";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Ref, SpellData, Spellcasting } from "@/lib/rules/types";
import type { ExportSpell } from "@/lib/shared/foundryExport";
import { exportCatalog } from "./entries";
import { instanceId, uniqueIds } from "./ids";

/** `instanceId` de la clase o subclase de un bloque lanzador. */
export const casterId = (b: Pick<CasterBlock, "class">): string =>
  instanceId(b.class, b.class.key.startsWith("subclass:") ? "subclass" : "class");

/**
 * Invocaciones del XPHB que se lanzan de verdad a voluntad («without expending a spell slot», sin usos). Cualquier otra
 * concesión sin usos conocidos (un uso al día, solo como ritual, a cambio de concentración…) sale como `special`.
 */
const AT_WILL: ReadonlySet<string> = new Set([
  "armor of shadows", "ascendant step", "fiendish vigor", "mask of many faces", "master of myriad forms", "misty visions",
  "one with shadows", "otherworldly leap", "pact of the chain", "visions of distant realms", "whispers of the grave",
].map((name) => `optionalFeature:${name}|xphb`));

type BlockSpell = { ref: Ref; name: string; origin?: string; prepared: ExportSpell["prepared"]; uses?: ExportSpell["uses"]; onlyUses?: true; atWill?: true };

// Cada conjuro del bloque una vez, aunque salga en varias listas: gana la primera (siempre preparado > preparado > libro)
function blockSpells(b: CasterBlock): BlockSpell[] {
  const out = new Map<string, BlockSpell>();
  const add = (s: BlockSpell) => {
    if (!out.has(refKey(s.ref))) out.set(refKey(s.ref), s);
  };
  const names = new Map([...b.known, ...b.spellbook].map((n) => [refKey(n.ref), n.name]));
  for (const c of b.cantrips) add({ ...c, prepared: "always" });
  for (const a of b.always) {
    add({ ...a.spell, origin: a.origin, prepared: "always", ...(a.origin === SPELL_MASTERY_ORIGIN ? { atWill: true } : {}) });
  }
  for (const ref of b.prepared) add({ ref, name: names.get(refKey(ref)) ?? "", prepared: "prepared" });
  for (const s of b.spellbook) add({ ...s, prepared: "unprepared" });
  for (const l of b.limited) {
    const uses = { max: l.max, used: l.used, key: l.key, ...(recoversOnShortRest(l.key) ? { short: true as const } : {}) };
    const existing = out.get(refKey(l.spell.ref));
    // Los Conjuros distintivos también se lanzan con espacios; un arcano, solo con su uso
    if (existing) existing.uses = uses;
    else add({ ...l.spell, origin: l.origin, prepared: "always", uses, onlyUses: true });
  }
  return [...out.values()];
}

export function exportSpells(d: Derived, entries: Map<string, CatalogEntry>): ExportSpell[] {
  const unique = uniqueIds();
  const { blocks, other, slots, limitedUsed } = d.spells;
  const own = blocks.flatMap((b) => {
    const casting = (entries.get(refKey(b.class))?.data as { spellcasting?: Spellcasting | null } | undefined)?.spellcasting;
    const method = casting?.progression === "pact" ? "pact" : "spell";
    const caster = casterId(b);
    return blockSpells(b).map((s): ExportSpell => ({
      ...exportCatalog(s.ref, entries.get(refKey(s.ref)), s.name),
      instanceId: unique(instanceId(s.ref, `caster:${caster}`)), caster, giver: refKey(b.class), origin: s.origin ?? b.name, ability: b.ability,
      method: s.atWill ? "atwill" : s.onlyUses ? "innate" : method, prepared: s.prepared, ...(s.uses ? { uses: s.uses } : {}),
      ...(s.prepared !== "always" && b.mode !== "levelUp" ? { canPrepare: true as const } : {}),
    }));
  });

  const hasSlots = Object.values(slots.levels).some((n) => n > 0) || !!slots.pact;
  // Una dote que se tiene dos veces llega con todos sus conjuros en cada una: cuentan una sola vez
  const giverOf = (o: (typeof other)[number]) => (o.giver ? refKey(o.giver) : o.origin);
  const granted = [...new Map(other.map((o) => [`${refKey(o.spell.ref)}@${giverOf(o)}`, o])).values()];
  const rest = granted.map((o): ExportSpell => {
    const entry = entries.get(refKey(o.spell.ref));
    const cantrip = (entry?.data as SpellData | undefined)?.level === 0;
    const max = innateMax(o.uses, d.proficiencyBonus);
    return {
      ...exportCatalog(o.spell.ref, entry, o.spell.name),
      // Con la clave de quien lo da y no con su nombre, que cambia al traducirlo
      instanceId: unique(instanceId(o.spell.ref, `other:${giverOf(o)}`)), caster: null, giver: o.giver ? refKey(o.giver) : null,
      origin: o.origin, ability: o.ability ?? null, prepared: "always",
      // Las reglas de 2024 dejan lanzar también con espacios los conjuros de especie y de dote
      method: cantrip ? "spell" : !o.innate ? (o.giver && AT_WILL.has(o.giver.key) ? "atwill" : "special") : hasSlots ? "spell" : "innate",
      ...(o.innate && !cantrip ? { uses: { max, used: Math.min(limitedUsed[innateKey(o.spell.ref)] ?? 0, max), key: innateKey(o.spell.ref) } } : {}),
    };
  });
  return [...own, ...rest];
}

/** Todos los conjuros del personaje, sin repetir: los que hay que cargar del catálogo antes de exportar. */
export function spellRefs(d: Derived): Ref[] {
  const refs = [...d.spells.blocks.flatMap((b) => blockSpells(b).map((s) => s.ref)), ...d.spells.other.map((o) => o.spell.ref)];
  return [...new Map(refs.map((r) => [refKey(r), r])).values()];
}
