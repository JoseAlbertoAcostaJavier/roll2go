// Lo que recuerda este navegador de cada personaje: el enlace, que lleva su clave, y las casillas. No va en el actor ni en los
// ajustes del mundo porque esos datos los reciben todos los jugadores.
import type { Section } from "./types";

export type Memory = { link?: string; sections?: Section[] };

const keyOf = (world: string, actorId: string) => `roll2go-importer.${world}.${actorId}`;

export function recall(world: string, actorId: string, store: Pick<Storage, "getItem"> = localStorage): Memory {
  try {
    const value = JSON.parse(store.getItem(keyOf(world, actorId)) ?? "{}");
    return typeof value === "object" && value !== null ? value : {};
  } catch {
    return {};
  }
}

/** Sin sitio o con el almacenamiento bloqueado no pasa nada: se volverá a pedir. */
export function remember(world: string, actorId: string, memory: Memory, store: Pick<Storage, "setItem"> = localStorage): void {
  try {
    store.setItem(keyOf(world, actorId), JSON.stringify(memory));
  } catch {}
}
