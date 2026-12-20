// Huella de un objeto importado: si cambia, alguien lo ha editado en FoundryVTT. No es seguridad, solo detectar cambios.
import { isRec } from "./convert/context";
import type { Rec } from "./types";

// Lo que cambia jugando y no cuenta como editar
const PLAY = new Set(["quantity", "equipped", "attuned", "container", "prepared", "sort", "folder"]);

const FOUNDRY_ID = /^[A-Za-z0-9]{16}$/;

// Lo que FoundryVTT apunta por su cuenta (fechas, versiones) no es una edición
const INTERNAL = new Set(["_id", "_stats"]);

// Claves ordenadas y sin los ids que se inventan en cada importación: los de las actividades y efectos cambian aunque el
// contenido sea el mismo. Los usos gastados, en cualquier sitio (también en las actividades), cuentan como 0
function stable(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stable);
  if (!isRec(value)) return value;
  const keys = Object.keys(value).filter((k) => !INTERNAL.has(k));
  if (keys.length && keys.every((k) => FOUNDRY_ID.test(k))) return keys.map((k) => JSON.stringify(stable(value[k]))).sort();
  return Object.fromEntries(keys.sort().map((k) => [k, stable(k === "uses" && isRec(value[k]) ? { ...value[k], spent: 0 } : value[k])]));
}

// FNV-1a de 32 bits
export function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}

export function fingerprint(item: { name: string; system: Rec; effects?: unknown[] }): string {
  const system = Object.fromEntries(Object.entries(item.system).filter(([k]) => !PLAY.has(k)));
  if (isRec(system.uses)) system.uses = { ...system.uses, spent: 0 };
  if (isRec(system.hd)) system.hd = { ...system.hd, spent: 0 };
  // Encender o apagar un efecto es jugar, no editar
  const effects = (item.effects ?? []).map((e) => (isRec(e) ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== "disabled")) : e));
  return hash(JSON.stringify(stable({ name: item.name, system, effects })));
}
