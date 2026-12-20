// Lo que recuerda este navegador de cada personaje: el enlace, que lleva su clave, y las casillas. No va en el actor ni en los
// ajustes del mundo porque esos datos los reciben todos los jugadores.
import { SECTIONS, type Section } from "./types";

/** `updateKey`: la clave de actualización de Roll2Go, aparte del enlace: solo se guarda aquí. */
export type Memory = { link?: string; sections?: Section[]; updateKey?: string };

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

// Lo que cambia jugando: al volver a importar no se pisa salvo que se marque
const PLAY: readonly Section[] = ["hp", "hitDice", "slots", "uses", "coins"];

/** Casillas de un personaje sin casillas recordadas. `imported`: la ficha ya es de este personaje. */
export function defaultSections(imported: boolean): Section[] {
  return SECTIONS.filter((s) => s !== "image" && !(imported && PLAY.includes(s)));
}

/**
 * Casillas al abrir la ventana: las recordadas o las de por defecto. En una ficha ya importada, lo que cambia jugando empieza
 * sin marcar siempre, para no pisar la partida sin querer.
 */
export function initialSections(remembered: readonly Section[] | undefined, imported: boolean): Section[] {
  const known = remembered?.filter((s) => SECTIONS.includes(s));
  return known ? known.filter((s) => !(imported && PLAY.includes(s))) : defaultSections(imported);
}
