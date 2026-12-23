// Escribe el plan en FoundryVTT. Si algo falla, deja el personaje como estaba.
import { isRec, MODULE_ID } from "./convert/context";
import { fingerprint } from "./fingerprint";
import type { ImportPlan } from "./plan";
import type { ItemSource, Rec } from "./types";

/** De dónde viene el personaje. Sin la clave del enlace: estos datos los reciben todos los jugadores del mundo. */
export type Origin = { characterId: string; url: string; updatedAt: string };
export type ApplyResult = { ok: true; portraitFailed: boolean } | { ok: false; restored: boolean; error: string };

/** Personajes que se están importando o automatizando ahora. */
export const running = new Set<string>();
const FLAG = `flags.${MODULE_ID}`;

// El HTML ya viene limpio de Roll2Go, pero un archivo lo puede haber escrito cualquiera
function cleaned(item: ItemSource): ItemSource {
  const clean = (v: unknown) => (typeof v === "string" ? foundry.utils.cleanHTML(v) : v);
  const { description } = item.system;
  return {
    ...item,
    system: isRec(description) ? { ...item.system, description: { ...description, value: clean(description.value) } } : item.system,
    effects: (item.effects ?? []).map((e) => (isRec(e) ? { ...e, description: clean(e.description) } : e)),
  };
}

const EXTENSIONS: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

async function uploadPortrait(actor: FoundryActor, portrait: Blob): Promise<string | null> {
  const extension = EXTENSIONS[portrait.type];
  if (!extension) return null;
  const picker = foundry.applications.apps.FilePicker.implementation;
  const folder = `worlds/${game.world.id}/roll2go`;
  // Si la carpeta ya existe, da error: no importa
  await picker.createDirectory("data", folder, { notify: false }).catch(() => null);
  const file = new File([portrait], `${actor.id}.${extension}`, { type: portrait.type });
  const result = await picker.upload("data", folder, file, {}, { notify: false });
  return (result && result.path) || null;
}

type Saved = { name: unknown; img: unknown; system: unknown; flags?: unknown; items?: Rec[] };

/** Devuelve el personaje a la copia de antes: quita lo creado, vuelve a poner lo quitado y deshace lo actualizado. */
async function restore(actor: FoundryActor, before: Saved, plan: ImportPlan): Promise<boolean> {
  try {
    const old = new Map((before.items ?? []).map((i) => [String(i._id), i]));
    // También los que cambiaron de tipo, creados con el id del que se quitó: vuelve el de antes
    const swapped = new Set(plan.remove);
    const created = plan.create.map((i) => String(i._id)).filter((id) => (!old.has(id) || swapped.has(id)) && actor.items.get(id));
    if (created.length) await actor.deleteEmbeddedDocuments("Item", created);
    const removed = plan.remove.filter((id) => old.has(id) && !actor.items.get(id)).map((id) => old.get(id)!);
    if (removed.length) await actor.createEmbeddedDocuments("Item", removed, { keepId: true });
    const changed = [...plan.update.map((i) => String(i._id)), ...plan.play.map((p) => String(p._id))];
    const updated = [...new Set(changed)].map((id) => old.get(id)).filter((i): i is Rec => !!i);
    if (updated.length) await actor.updateEmbeddedDocuments("Item", updated, { recursive: false, diff: false });
    await actor.update({ name: before.name, img: before.img, system: before.system, flags: before.flags ?? {} }, { recursive: false, diff: false });
    return true;
  } catch (err) {
    console.error("Roll2Go Importer | No se pudo restaurar el personaje:", err);
    return false;
  }
}

/** Si la página se cerró mientras se automatizaba, devuelve a esos objetos su marca, sin huellas: se volverán a enviar. */
async function repairMarks(actor: FoundryActor): Promise<void> {
  const mark = actor.flags[MODULE_ID];
  if (!isRec(mark) || !isRec(mark.automating)) return;
  const lost = Object.entries(mark.automating).filter(([id]) => actor.items.get(id))
    .map(([id, m]) => ({ _id: id, [FLAG]: { ...(m as Rec), sent: null, hash: null } }));
  if (lost.length) await actor.updateEmbeddedDocuments("Item", lost);
  await actor.update({ [`${FLAG}.automating`]: null });
}

export async function applyPlan(actor: FoundryActor, plan: ImportPlan, origin: Origin, portrait: Blob | null): Promise<ApplyResult> {
  if (running.has(actor.id)) return { ok: false, restored: true, error: "busy" };
  running.add(actor.id);
  const before = actor.toObject() as Saved;
  try {
    // Si la página se cierra a mitad, la próxima vez se sabrá
    await actor.update({ [`${FLAG}.pending`]: true });
    await repairMarks(actor);
    // Lo que ya estaba se sustituye entero: sus actividades cambian de id en cada importación
    if (plan.update.length) await actor.updateEmbeddedDocuments("Item", plan.update.map(cleaned), { recursive: false, diff: false });
    if (plan.play.length) await actor.updateEmbeddedDocuments("Item", plan.play);
    // Quitar antes de crear: un objeto que cambia de tipo se quita y se vuelve a crear con el mismo id
    if (plan.remove.length) await actor.deleteEmbeddedDocuments("Item", plan.remove);
    if (plan.create.length) {
      const created = await actor.createEmbeddedDocuments("Item", plan.create.map(cleaned), { keepId: true });
      // FoundryVTT descarta en silencio los que no valen
      if (created.length !== plan.create.length) throw new Error(`${created.length}/${plan.create.length}`);
    }
    // Después de los objetos: de las clases y la especie dependen los PG máximos
    const biography = plan.actorUpdate["system.details.biography.value"];
    await actor.update({
      ...plan.actorUpdate,
      ...(typeof biography === "string" ? { "system.details.biography.value": foundry.utils.cleanHTML(biography) } : {}),
      ...(plan.originalClass ? { "system.details.originalClass": plan.originalClass } : {}),
      [FLAG]: { ...origin, lines: plan.lines },
    });
    // Lo gastado en la mesa, sobre los máximos que ya ha calculado dnd5e con las clases nuevas
    const kept: Rec = {};
    if (plan.keepDamage !== null) {
      const hp = isRec(actor.system.attributes) && isRec(actor.system.attributes.hp) ? actor.system.attributes.hp : {};
      kept["system.attributes.hp.value"] = Math.max(0, Number(hp.max ?? 0) - plan.keepDamage);
    }
    const spells = isRec(actor.system.spells) ? actor.system.spells : {};
    if (plan.keepSlotsUsed) {
      for (const [key, slot] of Object.entries(spells)) {
        if (isRec(slot) && Number(slot.max) > 0) kept[`system.spells.${key}.value`] = Math.max(0, Number(slot.max) - (plan.keepSlotsUsed[key] ?? 0));
      }
    }
    if (Object.keys(kept).length) await actor.update(kept);
    // Lo gastado no pasa del máximo, que con fórmulas (@prof…) solo sabe calcularlo dnd5e
    const over = [...plan.update.map((i) => String(i._id)), ...plan.play.map((p) => String(p._id))].flatMap((id) => {
      const uses = actor.items.get(id)?.system.uses;
      // Una clase recién sustituida aún no tiene las escalas de CAT, y dnd5e cuenta como 0 la que falta
      const { system } = (actor.items.get(id)?.toObject() ?? {}) as { system?: Rec };
      if (isRec(system?.uses) && String(system.uses.max).includes("@scale") && isRec(uses) && Number(uses.max) === 0) return [];
      const max = isRec(uses) ? Number(uses.max) : NaN;
      return isRec(uses) && Number.isFinite(max) && Number(uses.spent) > max ? [{ _id: id, "system.uses.spent": max }] : [];
    });
    if (over.length) await actor.updateEmbeddedDocuments("Item", over);
    // Huella de lo que guardó FoundryVTT, con sus valores por defecto: así se sabrá si alguien lo edita
    const written = [...plan.update, ...plan.create].map((i) => String(i._id)).flatMap((id) => {
      const saved = actor.items.get(id)?.toObject() as { name: string; system: Rec; effects?: unknown[] } | undefined;
      return saved ? [{ _id: id, [`${FLAG}.hash`]: fingerprint(saved) }] : [];
    });
    if (written.length) await actor.updateEmbeddedDocuments("Item", written);
    await actor.update({ [`${FLAG}.pending`]: false });
  } catch (err) {
    console.error("Roll2Go Importer | Error al importar:", err);
    const restored = await restore(actor, before, plan);
    running.delete(actor.id);
    return { ok: false, restored, error: err instanceof Error ? err.message : String(err) };
  }
  // El retrato, al final: si no se puede subir, el personaje ya está bien
  let image: string | null = null;
  if (portrait) {
    image = await uploadPortrait(actor, portrait).catch(() => null);
    if (image) await actor.update({ img: image }).catch(() => (image = null));
  }
  running.delete(actor.id);
  return { ok: true, portraitFailed: !!portrait && !image };
}
