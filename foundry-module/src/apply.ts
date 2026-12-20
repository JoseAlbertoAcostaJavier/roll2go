// Escribe el plan en FoundryVTT. Si algo falla, deja el personaje como estaba.
import { isRec, MODULE_ID } from "./convert/context";
import type { ImportPlan } from "./plan";
import type { ItemSource, Rec } from "./types";

/** De dónde viene el personaje. Sin la clave del enlace: estos datos los reciben todos los jugadores del mundo. */
export type Origin = { characterId: string; url: string; updatedAt: string };
export type ApplyResult = { ok: true; portraitFailed: boolean } | { ok: false; restored: boolean; error: string };

const running = new Set<string>();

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

async function restore(actor: FoundryActor, before: Rec, created: string[]): Promise<boolean> {
  try {
    const left = created.filter((id) => actor.items.get(id));
    if (left.length) await actor.deleteEmbeddedDocuments("Item", left);
    await actor.update({ name: before.name, img: before.img, system: before.system }, { recursive: false, diff: false });
    return true;
  } catch (err) {
    console.error("Roll2Go Importer | No se pudo restaurar el personaje:", err);
    return false;
  }
}

export async function applyPlan(actor: FoundryActor, plan: ImportPlan, origin: Origin, portrait: Blob | null): Promise<ApplyResult> {
  if (running.has(actor.id)) return { ok: false, restored: true, error: "busy" };
  running.add(actor.id);
  const before = actor.toObject();
  const ids = plan.items.map((i) => String(i._id));
  try {
    // Los objetos primero: de las clases y la especie dependen los PG máximos con los que se guardan los actuales
    if (plan.items.length) {
      const created = await actor.createEmbeddedDocuments("Item", plan.items.map(cleaned), { keepId: true });
      // FoundryVTT descarta en silencio los que no valen
      if (created.length !== plan.items.length) throw new Error(`${created.length}/${plan.items.length}`);
    }
    const image = portrait ? await uploadPortrait(actor, portrait).catch(() => null) : null;
    const biography = plan.actorUpdate["system.details.biography.value"];
    await actor.update({
      ...plan.actorUpdate,
      ...(typeof biography === "string" ? { "system.details.biography.value": foundry.utils.cleanHTML(biography) } : {}),
      ...(plan.originalClass ? { "system.details.originalClass": plan.originalClass } : {}), ...(image ? { img: image } : {}),
      [`flags.${MODULE_ID}`]: origin,
    });
    return { ok: true, portraitFailed: !!portrait && !image };
  } catch (err) {
    console.error("Roll2Go Importer | Error al importar:", err);
    return { ok: false, restored: await restore(actor, before, ids), error: err instanceof Error ? err.message : String(err) };
  } finally {
    running.delete(actor.id);
  }
}
