// Automatiza lo importado, objeto a objeto, después de una importación correcta. Un fallo deja su objeto como estaba.
import { applyBonus, isBonus } from "../convert/bonus";
import { running } from "../apply";
import { isRec, MODULE_ID } from "../convert/context";
import { fingerprint } from "../fingerprint";
import { takeSnapshot, type ImportedItem } from "../snapshot";
import type { Rec } from "../types";
import type { Automator, Scaler } from "./cat";
import { broughtFlags, candidates, giveBack, liveSource, ownersOf, pickAutomation, type AutomationMark, type Picked } from "./plan";

/** `failed`: `instanceId` de lo que no se ha podido automatizar. */
export type AutomateResult = { applied: number; failed: string[] };

const FLAG = `flags.${MODULE_ID}`;
const REPLACE = { recursive: false, diff: false };
const isStructure = (i: { type: string }) => i.type === "class" || i.type === "subclass";

/** Lo que puede dar un rasgo, como lo llama CAT: «subclass:soulknife». */
const ORIGINS = ["class", "subclass", "race", "background"];
const originOf = (i: { type: string; system: Rec }) => `${i.type}:${String(i.system.identifier ?? "")}`;

type Chosen = Picked & { item: ImportedItem };

/** Lo que se puede automatizar ahora en la ficha, con la automatización elegida. */
export function automatable(actor: FoundryActor, cat: Automator): Chosen[] {
  const origins = [...actor.items].filter((i) => ORIGINS.includes(i.type)).map(originOf);
  return candidates(takeSnapshot(actor)).flatMap((item) => {
    const doc = actor.items.get(item.id);
    const picked = doc ? pickAutomation(cat.list(doc), ownersOf(item.flags), origins) : null;
    return picked ? [{ item, ...picked }] : [];
  });
}

async function restore(actor: FoundryActor, copy: Rec): Promise<void> {
  const id = String(copy._id);
  const now = actor.items.get(id);
  if (now && now.type === copy.type) return void (await actor.updateEmbeddedDocuments("Item", [copy], REPLACE));
  if (now) await actor.deleteEmbeddedDocuments("Item", [id]);
  await actor.createEmbeddedDocuments("Item", [copy], { keepId: true });
}

async function automateOne(actor: FoundryActor, cat: Automator, { item, automation, origin }: Chosen): Promise<boolean> {
  const doc = actor.items.get(item.id);
  if (!doc) return false;
  const copy = doc.toObject();
  try {
    // CAT mira de quién es el rasgo por su origen, que solo tienen los que da una clase del compendio. Solo en memoria
    const giver = origin && !(isRec(doc.flags.dnd5e) && doc.flags.dnd5e.advancementOrigin) ? [...actor.items].find((i) => originOf(i) === origin) : null;
    if (giver) doc.updateSource({ "flags.dnd5e.advancementOrigin": `${giver.id}.roll2go` });
    await cat.apply(doc, automation);
    // CAT no avisa si no hace nada: hay que mirarlo
    const now = actor.items.get(item.id);
    if (!now || now.type !== doc.type || liveSource(now.flags) !== automation.source) throw new Error("sin cambios");
    const max = isRec(now.system.uses) ? Number(now.system.uses.max) : NaN;
    await actor.updateEmbeddedDocuments("Item", [giveBack(copy, now.toObject(), Number.isFinite(max) ? max : null)], REPLACE);
    return true;
  } catch (err) {
    console.error(`Roll2Go Importer | No se pudo automatizar «${item.name}»:`, err);
    await restore(actor, copy);
    return false;
  }
}

/** Huella de lo que hay guardado ahora: lo que ha cambiado CAT no es una edición del jugador. */
async function writeHashes(actor: FoundryActor, ids: string[]): Promise<void> {
  const hashes = ids.flatMap((id) => {
    const saved = actor.items.get(id)?.toObject() as { name: string; system: Rec; effects?: unknown[] } | undefined;
    return saved ? [{ _id: id, [`${FLAG}.hash`]: fingerprint(saved) }] : [];
  });
  if (hashes.length) await actor.updateEmbeddedDocuments("Item", hashes);
}

/** Clases y subclases que nadie ha editado. */
const untouched = (actor: FoundryActor) => [...takeSnapshot(actor).items.values()].filter((i) => isStructure(i) && i.hash && !i.edited).map((i) => i.id);

async function addScales(actor: FoundryActor, cat: Scaler): Promise<void> {
  for (const { id, flags } of [...actor.items]) if (isRec(flags[MODULE_ID]) && liveSource(flags)) await cat.addScales(actor.items.get(id)!);
}

/** Al sustituir una clase se van las escalas que le puso CAT, y lo ya automatizado las necesita: vuelve a ponerlas. */
export async function refreshScales(actor: FoundryActor, cat: Scaler): Promise<void> {
  const structures = untouched(actor);
  try {
    await addScales(actor, cat);
  } finally {
    await writeHashes(actor, structures);
  }
}

export async function automate(actor: FoundryActor, cat: Automator): Promise<AutomateResult> {
  // Otra ventana del mismo personaje no puede importar mientras tanto
  if (running.has(actor.id)) return { applied: 0, failed: [] };
  running.add(actor.id);
  try {
    return await automateAll(actor, cat);
  } finally {
    running.delete(actor.id);
  }
}

async function automateAll(actor: FoundryActor, cat: Automator): Promise<AutomateResult> {
  const chosen = automatable(actor, cat);
  const structures = untouched(actor);
  const done: string[] = [];
  const failed: string[] = [];
  try {
    // CAT borra las marcas: si la página se cierra a mitad, aquí queda qué era cada objeto
    if (chosen.length) await actor.update({ [`${FLAG}.automating`]: Object.fromEntries(chosen.map(({ item }) => [item.id, item.flags[MODULE_ID]])) });
    for (const one of chosen) {
      if (await automateOne(actor, cat, one)) done.push(one.item.id);
      else failed.push(one.item.instanceId);
    }
    // Todas, no solo las de ahora: la clase puede haberse sustituido en esta importación
    await addScales(actor, cat);
  } finally {
    await writeHashes(actor, [...done, ...structures]);
  }
  // Si algo se ha cortado antes, las marcas se quedan: la siguiente importación repara con ellas la ficha
  if (chosen.length) await actor.update({ [`${FLAG}.automating`]: null });
  return { applied: done.length, failed };
}

/** Opción de la actualización: hay que volver a calcular la huella cuando se guarde. */
const REHASH = "roll2goRehash";

/**
 * Antes de que otro módulo sustituya entero un objeto importado (actualizar a mano su automatización, por ejemplo), pone en los
 * cambios la marca de Roll2Go: sin ella, la siguiente importación no lo reconocería y lo duplicaría.
 */
export function keepMark(item: FoundryItem, changes: Rec, options: Rec): void {
  const mark = item.flags[MODULE_ID];
  if (options.recursive !== false || !isRec(mark) || !isRec(changes.flags) || MODULE_ID in changes.flags) return;
  const kept = structuredClone(mark);
  const { cat } = changes.flags;
  if (isRec(cat) && isRec(cat.automation)) {
    const { source, version } = cat.automation;
    const before = isRec(kept.automation) ? (kept.automation as AutomationMark).flags : [];
    const flags = [...new Set([...before, ...broughtFlags(changes.flags, item.flags)])];
    kept.automation = { source: String(source ?? ""), version: String(version ?? ""), flags } satisfies AutomationMark;
    // CAT trae el objeto normal: vuelve su mejora
    if (isBonus(mark.bonus) && isRec(changes.system)) changes.system = applyBonus(item.type, changes.system, mark.bonus);
    // Si nadie lo había editado, el cambio es solo de la automatización
    if (mark.hash === fingerprint(item.toObject() as Parameters<typeof fingerprint>[0])) options[REHASH] = true;
  }
  changes.flags[MODULE_ID] = kept;
}

/** Después de esa sustitución. `mine`: la ha hecho este usuario. */
export async function rehash(item: FoundryItem, options: Rec, mine: boolean): Promise<void> {
  // Mientras automatiza Roll2Go, las huellas las escribe él al final
  if (options[REHASH] && mine && item.actor && !running.has(item.actor.id)) await writeHashes(item.actor, [item.id]);
}
