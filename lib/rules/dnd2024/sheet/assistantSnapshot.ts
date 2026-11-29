// Ficha compacta para el Asistente de Rol: los valores ya calculados por `derive` (los mismos de la ficha), en unas pocas
// líneas de texto. Solo lo que sirve para responder sobre reglas, build y uso del personaje: nada de notas, biografía,
// dinero ni datos de la cuenta. Las listas largas se recortan para no llenar el prompt.
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { CharacterProfile } from "@/lib/rules/catalog/catalogContextText";
import { ABILITIES, type BackgroundData, type ClassData, type SpeciesData } from "@/lib/rules/types";
import type { Derived } from "@/lib/rules/dnd2024/derive";
import type { AnySheet, Named } from "@/lib/rules/dnd2024/sheet/sheet";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import { ABILITY_ABBR, SKILL_NAMES, fmtMod, skillName } from "@/lib/rules/dnd2024/sheet/labels";
import { SKILLS_SOURCE } from "@/lib/rules/dnd2024/sheet/upgrade";

const MAX_ITEMS = 12;
const MAX_SPELLS = 30;
const MAX_CHARS = 3500;

const clean = (s: string) => s.replace(/[<>]/g, "").trim();
const cap = (list: string[], max = MAX_ITEMS) =>
  list.length > max ? `${list.slice(0, max).join(", ")} y ${list.length - max} más` : list.join(", ");

export type SnapshotOptions = {
  name: string;
  /** Borrador sin guardar del creador: todo es provisional. */
  draft: boolean;
  /** Lo que aún falta por elegir (borrador). */
  missing?: string[];
  /** Elecciones quitadas por ser de libros que no puede usar. */
  removed?: string[];
};

/** Texto de la ficha entre etiquetas `<personaje>`. */
export function assistantSnapshot(
  sheet: AnySheet,
  d: Derived,
  entries: Map<string, CatalogEntry>,
  opts: SnapshotOptions,
): string {
  const nameOf = (n: Named | null | undefined) => {
    if (!n?.ref.key) return null;
    const e = entries.get(refKey(n.ref));
    return clean(e ? (e.nameEs ?? e.name) : n.name) || null;
  };
  const lines: string[] = [];
  const name = clean(opts.name);
  if (name) lines.push(`Nombre: ${name}`);

  // El nombre de la clase, del catálogo (en el borrador, la hoja provisional no lo lleva)
  const classes = d.classes.map((c) => {
    const name = clean(c.name) || nameOf({ ref: c.ref, name: "" }) || "Clase";
    return `${name} ${c.level}${c.subclass ? ` (${clean(c.subclass)})` : ""}`;
  });
  lines.push(`Nivel ${d.level || 1}${classes.length ? ` · ${classes.join(" / ")}` : " · sin clase elegida"}`);
  const species = nameOf(sheet.species);
  const lineage = nameOf(sheet.lineage);
  const background = nameOf(sheet.background);
  lines.push(
    `Especie: ${species ? `${species}${lineage ? ` (${lineage})` : ""}` : "sin elegir"} · Trasfondo: ${background ?? "sin elegir"}`,
  );

  lines.push(`Características: ${ABILITIES.map((a) => `${ABILITY_ABBR[a]} ${d.abilities[a].score} (${fmtMod(d.abilities[a].mod)})`).join(", ")}`);
  lines.push(
    `Competencia ${fmtMod(d.proficiencyBonus)} · PG máx. ${d.hp.max} · CA ${d.ac} · Iniciativa ${fmtMod(d.initiative)} · Velocidad ${d.speed} pies` +
      (d.darkvision ? ` · Visión en la oscuridad ${d.darkvision} pies` : ""),
  );
  if (d.armorWarning) lines.push(`Aviso de armadura: ${clean(d.armorWarning)}`);

  const saves = d.saves.filter((s) => s.proficient).map((s) => `${ABILITY_ABBR[s.ability]} ${fmtMod(s.total)}`);
  if (saves.length) lines.push(`Salvaciones con competencia: ${saves.join(", ")}`);
  const skills = d.skills
    .filter((s) => s.proficiency > 0)
    .map((s) => `${skillName(s.id)} ${fmtMod(s.total)}${s.proficiency === 2 ? " (pericia)" : ""}`);
  if (skills.length) lines.push(`Habilidades con competencia: ${cap(skills)}`);
  lines.push(...skillChoiceLines(sheet, entries, d));

  const attacks = d.attacks.slice(0, 6).map((a) => `${clean(a.name)} ${fmtMod(a.bonus)}, ${a.damage} ${a.damageType.toLowerCase()}`);
  if (attacks.length) lines.push(`Ataques: ${attacks.join("; ")}`);

  for (const b of d.spells.blocks) {
    const caster = clean(b.name) || nameOf({ ref: b.class, name: "" }) || "su clase";
    const known = [...b.cantrips, ...b.known, ...b.spellbook].map((s) => clean(s.name));
    lines.push(
      `Conjuros de ${caster}: CD ${b.dc}, ataque ${fmtMod(b.attack)}, nivel máximo ${b.maxSpellLevel}` +
        (known.length ? `; conoce ${cap(known, MAX_SPELLS)}` : ""),
    );
  }
  const slots = Object.entries(d.spells.slots.levels).filter(([, n]) => n > 0).map(([lvl, n]) => `${n} de nivel ${lvl}`);
  if (d.spells.slots.pact) slots.push(`${d.spells.slots.pact.count} de pacto de nivel ${d.spells.slots.pact.level}`);
  if (slots.length) lines.push(`Espacios de conjuro: ${slots.join(", ")}`);

  const features = d.features.flatMap((g) => g.features.map((f) => clean(f.name)));
  if (features.length) lines.push(`Rasgos y dotes: ${cap([...new Set(features)], 20)}`);

  if (sheet.version === 2) {
    const equipped = sheet.inventory.items.filter((i) => i.equipped).map((i) => clean(i.name));
    if (equipped.length) lines.push(`Equipado: ${cap(equipped)}`);
  }

  const missing = (opts.missing ?? []).map(clean).filter(Boolean);
  if (missing.length) lines.push(`Falta por elegir: ${cap(missing, 20)}`);
  if (opts.removed?.length) lines.push(`Elecciones fuera de los libros permitidos (no se tienen en cuenta): ${opts.removed.join(", ")}`);

  let body = lines.join("\n");
  if (body.length > MAX_CHARS) body = `${body.slice(0, MAX_CHARS)}\n[...ficha recortada]`;
  const state = opts.draft ? "borrador provisional sin guardar" : "ficha guardada";
  return `<personaje estado="${state}">\n${body}\n</personaje>`;
}

// Opciones de una elección sin las que ya tiene por otra vía; «any» en el catálogo = cualquiera de las 18
// (una lista vacía con cantidad también es «cualquiera»: así llega el Bardo si el catálogo no trae los nombres). Con el
// bonificador que tendría con competencia y de mejor a peor: el modelo no elige las primeras de la lista sin más.
const available = (from: string[], taken: Set<string>, d: Derived) => {
  const prof = (id: string) => {
    const row = d.skills.find((r) => r.id === id);
    return row ? d.abilities[row.ability].mod + d.proficiencyBonus : null;
  };
  return (!from.length || from.some((id) => id.toLowerCase() === "any") ? Object.keys(SKILL_NAMES) : from.map((id) => id.toLowerCase()))
    .filter((id) => !taken.has(id))
    .map((id) => ({ id, total: prof(id) }))
    .sort((a, b) => (b.total ?? -99) - (a.total ?? -99))
    .map(({ id, total }) => (total === null ? skillName(id) : `${skillName(id)} ${fmtMod(total)}`));
};

/* Opciones reales de habilidades según el catálogo, ya filtradas: un modelo pequeño no resta bien por su cuenta, así que
   la lista que recibe es exactamente la que puede elegir (sin las que ya da el trasfondo o la especie). Sin clase, lo
   dice en vez de dejar que recomiende a ciegas. */
function skillChoiceLines(sheet: AnySheet, entries: Map<string, CatalogEntry>, d: Derived): string[] {
  const data = <T,>(n: Named | null | undefined) => (n?.ref.key ? (entries.get(refKey(n.ref))?.data as T | undefined) : undefined);
  const out: string[] = [];
  const bg = data<BackgroundData>(sheet.background);
  const species = data<SpeciesData>(sheet.species);
  const fixed = [...(bg?.skills ?? []), ...(species?.skills.fixed ?? [])].map((s) => s.toLowerCase()).filter((s) => s !== "any");
  if (fixed.length) out.push(`Ya tiene por trasfondo o especie (no se eligen otra vez): ${fixed.map(skillName).join(", ")}`);
  const taken = new Set(fixed);
  if (species?.skills.choose) {
    out.push(`Habilidades de especie: elige ${species.skills.choose.count} de: ${available(species.skills.choose.from, taken, d).join(", ")}`);
  }
  const firstClass = sheet.version === 1 ? sheet.classes[0] : sheet.levels[0]?.class;
  const klass = data<ClassData>(firstClass);
  if (!firstClass?.ref.key || !klass) {
    out.push("Habilidades de clase: aún no hay clase elegida; no se pueden recomendar hasta elegirla.");
  } else if (klass.skills?.count) {
    const chosen = (sheet.version === 1
      ? sheet.classes[0]?.skills ?? []
      : ((sheet.levels[0]?.choices.find((c) => c.source === SKILLS_SOURCE)?.value as string[] | undefined) ?? []))
      .map((s) => s.toLowerCase());
    out.push(
      `Habilidades de clase: elige exactamente ${klass.skills.count} de (con el bonificador que tendría, de mejor a peor): ${available(klass.skills.from, taken, d).join(", ")}` +
        (chosen.length ? ` (elegidas: ${chosen.map(skillName).join(", ")})` : " (aún sin elegir)"),
    );
  }
  return out;
}

/** Clases y niveles del personaje para filtrar la búsqueda del catálogo (nombres del catálogo en español e inglés). */
export function characterProfile(d: Derived, entries: Map<string, CatalogEntry>, levelUp = false): CharacterProfile {
  return {
    classes: d.classes.map((c) => {
      const e = entries.get(refKey(c.ref));
      return { names: [c.name, e?.name, e?.nameEs].filter((n): n is string => !!n), level: c.level };
    }),
    ...(levelUp ? { levelUp: true } : {}),
  };
}
