// Comprobación de después de importar: lo que calcula dnd5e frente a lo que calcula Roll2Go. Solo se enseña; no se fuerza nada.
import { ABILITIES } from "@/lib/rules/types";
import type { FoundryExport } from "@/lib/shared/foundryExport";
import { isRec, MODULE_ID } from "./convert/context";
import { SKILLS } from "./convert/ids";
import type { Section } from "./types";

export type Values = {
  level: number; hpMax: number; ac: number; initiative: number; speed: number;
  abilities: Record<string, number>; saves: Record<string, number>; skills: Record<string, number>; slots: Record<string, number>;
  /** Por `instanceId` de la clase o subclase lanzadora. */
  spellDc: Record<string, number>;
};
/** `label`: clave de `lang`; `detail`: de qué característica, habilidad o nivel. */
export type Difference = { label: string; detail: string; foundry: number; roll2go: number };

export function expectedValues(e: FoundryExport["expected"]): Values {
  return {
    level: e.level, hpMax: e.hpMax, ac: e.ac, initiative: e.initiative, speed: e.speed, abilities: e.abilities, saves: e.saves, skills: e.skills,
    slots: { ...e.slots.levels, ...(e.slots.pact ? { pact: e.slots.pact.count } : {}) }, spellDc: e.spellDc,
  };
}

const at = (o: unknown, path: string): unknown => path.split(".").reduce<unknown>((v, k) => (isRec(v) ? v[k] : undefined), o);
const number = (v: unknown) => (typeof v === "number" ? v : Number(v ?? 0) || 0);

export function readValues(actor: Pick<FoundryActor, "system"> & { items: Iterable<Pick<FoundryItem, "flags" | "system">> }): Values {
  const get = (path: string) => number(at(actor.system, path));
  const slots: Record<string, number> = { pact: get("spells.pact.max") };
  for (let level = 1; level <= 9; level++) slots[level] = get(`spells.spell${level}.max`);
  return {
    level: get("details.level"), hpMax: get("attributes.hp.max"), ac: get("attributes.ac.value"), initiative: get("attributes.init.total"),
    speed: get("attributes.movement.speeds.walk") + get("attributes.movement.bonus"),
    abilities: Object.fromEntries(ABILITIES.map((a) => [a, get(`abilities.${a}.value`)])),
    saves: Object.fromEntries(ABILITIES.map((a) => [a, get(`abilities.${a}.save.value`)])),
    skills: Object.fromEntries(Object.entries(SKILLS).map(([name, id]) => [name, get(`skills.${id}.total`)])), slots,
    spellDc: Object.fromEntries([...actor.items].flatMap((i) => {
      const id = at(i.flags, `${MODULE_ID}.instanceId`);
      return typeof id === "string" ? [[id, number(at(i.system, "spellcasting.save"))]] : [];
    })),
  };
}

// Cada valor depende de varias partes del personaje: solo se compara si se han importado todas
const NEEDS: { key: keyof Values; needs: Section[] }[] = [
  { key: "level", needs: ["classes"] }, { key: "hpMax", needs: ["classes", "abilities", "origin", "features"] },
  { key: "ac", needs: ["abilities", "origin", "features", "weapons", "gear"] }, { key: "initiative", needs: ["abilities", "features"] },
  { key: "speed", needs: ["origin", "features", "gear"] }, { key: "abilities", needs: ["abilities", "gear"] },
  { key: "saves", needs: ["abilities", "classes", "features", "gear"] }, { key: "skills", needs: ["abilities", "classes", "features", "gear"] },
  { key: "slots", needs: ["classes"] }, { key: "spellDc", needs: ["abilities", "classes", "gear"] },
];

export function compare(roll2go: Values, foundry: Values, sections: ReadonlySet<Section>): Difference[] {
  return NEEDS.filter(({ needs }) => needs.every((s) => sections.has(s))).flatMap(({ key }) => {
    const [a, b] = [roll2go[key], foundry[key]];
    if (typeof a === "number") return a === b ? [] : [{ label: key, detail: "", roll2go: a, foundry: b as number }];
    return Object.entries(a).flatMap(([detail, value]) => {
      const other = (b as Record<string, number>)[detail] ?? 0;
      return value === other ? [] : [{ label: key, detail, roll2go: value, foundry: other }];
    });
  });
}
