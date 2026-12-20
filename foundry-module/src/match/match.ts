// Qué documento de los compendios es cada cosa del personaje. Solo coincidencias exactas: ante la duda se crea desde Roll2Go.
import type { ExportEntry, FoundryExport } from "@/lib/shared/foundryExport";
import type { CompendiumDoc, Rec } from "../types";
import { choiceName, compendiumName, normalize } from "./aliases";
import type { Library } from "./library";

export type Matches = Map<string, CompendiumDoc>;
/** Rasgo que da el documento de la especie y que Roll2Go no exporta aparte (Dureza enana…). */
export type Granted = { instanceId: string; from: string; doc: CompendiumDoc; level: number };

const ITEM_TYPES = ["weapon", "equipment", "consumable", "tool", "container", "loot"];
const SEARCH: Partial<Record<ExportEntry["kind"], { types: string[]; subtype?: string }>> = {
  species: { types: ["race"] }, background: { types: ["background"] }, class: { types: ["class"] }, spell: { types: ["spell"] },
  feat: { types: ["feat"], subtype: "feat" }, optionalFeature: { types: ["feat"], subtype: "class" }, lineage: { types: ["feat"], subtype: "race" },
  item: { types: ITEM_TYPES },
};

/** Avances de un documento, sea cual sea la forma en que los guarde (objeto por id o lista). */
export const advancements = (doc: CompendiumDoc): Rec[] => Object.values((doc.source.system.advancement ?? {}) as Record<string, Rec>);

/** Id que se da a una opción elegida de un rasgo, que en Roll2Go no lo tiene propio. */
export const choiceId = (entry: Pick<ExportEntry, "instanceId">, key: string): string => `${entry.instanceId}/${key}`;

async function grantsOf(doc: CompendiumDoc, library: Library): Promise<{ doc: CompendiumDoc; level: number }[]> {
  const out: { doc: CompendiumDoc; level: number }[] = [];
  for (const a of advancements(doc)) {
    if (a.type !== "ItemGrant") continue;
    for (const { uuid } of ((a.configuration as { items?: { uuid: string }[] } | undefined)?.items ?? [])) {
      const granted = await library.get(uuid);
      if (granted) out.push({ doc: granted, level: Number(a.level ?? 0) });
    }
  }
  return out;
}

// «Improved Brutal Strike (2)» es el mismo rasgo a un nivel superior
const sameFeature = (doc: CompendiumDoc, name: string) => normalize(doc.source.name).replace(/ \(\d\)$/, "") === normalize(name);

export async function matchAll(data: FoundryExport, library: Library): Promise<{ matches: Matches; granted: Granted[] }> {
  const matches: Matches = new Map();
  const granted: Granted[] = [];
  const own = new Set(data.books.filter((b) => b.license === "own").map((b) => b.id));
  const grants = new Map<string, Awaited<ReturnType<typeof grantsOf>>>();
  const put = (id: string, doc: CompendiumDoc | null | undefined) => {
    if (doc) matches.set(id, doc);
  };
  const find = (kind: ExportEntry["kind"], name: string) => {
    const search = SEARCH[kind];
    return search ? library.find({ ...search, name: compendiumName(kind, name) }) : null;
  };

  // Los rasgos se buscan en lo que concede su clase o subclase, que tiene que estar ya emparejada
  const order = (e: ExportEntry) => (e.kind === "class" ? 0 : e.kind === "subclass" ? 1 : 2);
  for (const e of [...data.entries].sort((a, b) => order(a) - order(b))) {
    if (own.has(e.bookId)) continue;
    if (e.kind === "subclass") {
      const cls = matches.get(e.from?.instanceId ?? "");
      const classIdentifier = cls?.source.system.identifier;
      if (typeof classIdentifier === "string") {
        put(e.instanceId, await library.find({ types: ["subclass"], name: normalize(e.name), classIdentifier }));
      }
    } else if (e.kind === "classFeature" || e.kind === "subclassFeature") {
      const giver = e.from?.instanceId;
      const doc = giver ? matches.get(giver) : undefined;
      if (giver && doc) {
        if (!grants.has(giver)) grants.set(giver, await grantsOf(doc, library));
        put(e.instanceId, grants.get(giver)!.find((g) => g.level === e.from!.level && sameFeature(g.doc, e.name))?.doc);
      }
    } else put(e.instanceId, await find(e.kind, e.name));

    for (const c of e.chosen ?? []) {
      const name = choiceName(c.key);
      if (name) put(choiceId(e, c.key), await library.find({ types: ["feat"], name }));
    }
  }

  for (const e of data.entries) {
    const doc = e.kind === "species" ? matches.get(e.instanceId) : undefined;
    if (!doc) continue;
    for (const g of await grantsOf(doc, library)) {
      if (g.level <= data.expected.level) granted.push({ instanceId: `${e.instanceId}/${g.doc.source._id}`, from: e.instanceId, ...g });
    }
  }
  for (const s of data.spells) if (!own.has(s.bookId)) put(s.instanceId, await find("spell", s.name));
  for (const i of data.inventory) if (i.entry && !own.has(i.entry.bookId)) put(i.instanceId, await find("item", i.entry.name));
  return { matches, granted };
}
