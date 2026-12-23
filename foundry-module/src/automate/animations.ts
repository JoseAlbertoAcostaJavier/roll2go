// Automated Animations busca las animaciones por el nombre del objeto y su tabla está en inglés. Antes de lanzar cada una avisa a los
// demás módulos: aquí se le da el nombre en 5etools para que vuelva a buscar. No se escribe nada en la ficha.
import { isRec, MODULE_ID } from "../convert/context";
import type { Rec } from "../types";
import { defersAnimation } from "./cat";

type Doc = { name: string; flags?: Rec };
type EffectDoc = Doc & { parent?: unknown; origin?: string | null; statuses?: Set<string> };
/** Lo que Automated Animations pasa en su aviso. Con `recheckAnimation` vuelve a buscar con el `item` que se le deje. */
export type AnimationWorkflow = { item?: Doc; activeEffect?: boolean; recheckAnimation?: boolean };

/** Nombre en 5etools de un objeto importado de un libro oficial. */
export function englishName(item: Doc): string | null {
  const mark = item.flags?.[MODULE_ID];
  const source = isRec(mark) ? mark.source5e : null;
  return isRec(source) && typeof source.name === "string" && source.name ? source.name : null;
}

type Linked = { documentName?: string; item?: unknown; parent?: unknown };
const asItem = (doc: unknown): Doc | null => ((doc as Linked | null)?.documentName === "Item" ? (doc as Doc) : null);

/** El objeto del que sale un efecto, aunque esté en otro personaje. */
function itemOf(effect: EffectDoc): Doc | null {
  const own = asItem(effect.parent);
  if (own) return own;
  const dnd5e = effect.flags?.dnd5e;
  const uuid = (isRec(dnd5e) && isRec(dnd5e.item) && dnd5e.item.uuid) || effect.origin;
  // El origen puede ser el objeto, una de sus actividades o uno de sus efectos
  const from = typeof uuid === "string" ? (fromUuidSync(uuid, { strict: false }) as Linked | null) : null;
  return asItem(from) ?? asItem(from?.item) ?? asItem(from?.parent);
}

function effectName(effect: EffectDoc): string | null {
  const item = itemOf(effect);
  const english = item && englishName(item);
  if (!english) return null;
  // Así llama la tabla a los efectos de concentración
  return effect.statuses?.has("concentrating") ? `Concentrating: ${english}` : effect.name.split(item.name).join(english);
}

/** El mismo documento con otro nombre, solo para quien lo lea. Sobre un objeto vacío: `name` puede ser fijo en el de verdad. */
const renamed = (doc: Doc, name: string): Doc => new Proxy({} as Doc, {
  get: (_, key) => {
    if (key === "name") return name;
    // Con el documento de verdad como receptor: tiene campos privados
    const value: unknown = Reflect.get(doc, key, doc);
    return typeof value === "function" ? value.bind(doc) : value;
  },
  has: (_, key) => key in doc,
  getPrototypeOf: () => Object.getPrototypeOf(doc) as object,
});

const plain = (name: string) => name.replace(/\s+/g, "").toLowerCase();

/** Escucha «AutomatedAnimations-WorkflowStart». `found`: la animación que ya ha encontrado, o `false`. */
export function animateInEnglish(data: AnimationWorkflow, found: unknown): void {
  try {
    const doc = data.item;
    const animation: Rec = isRec(found) ? found : {};
    if (!doc || animation.isCustomized) return;
    const name = data.activeEffect ? effectName(doc) : englishName(doc);
    if (!name || name === doc.name || (!data.activeEffect && defersAnimation(doc))) return;
    // El nombre que se ve está en la tabla: lo ha elegido el jugador
    if (typeof animation.label === "string" && plain(animation.label) === plain(doc.name)) return;
    data.item = renamed(doc, name);
    data.recheckAnimation = true;
  } catch (err) {
    console.error("Roll2Go Importer | No se pudo buscar la animación:", err);
  }
}
