// Lo único que sabe hablar con CAT (Coven's Automation Toolkit). Solo usa sus funciones públicas; si cambian, no se automatiza.
import { isRec } from "../convert/context";
import type { Rec } from "../types";
import { liveSource, type Automation } from "./plan";

/** Por qué no se puede automatizar aquí. */
export type Unavailable = "missing" | "noSources" | "permission" | "version";
/** Pone en la clase o subclase las escalas que pide la automatización que ya tiene el objeto. */
export type Scaler = { addScales(item: FoundryItem): Promise<void> };
export type Automator = Scaler & {
  /** Las automatizaciones que hay para un objeto, por orden de preferencia. */
  list(item: FoundryItem): Automation[];
  apply(item: FoundryItem, automation: Automation): Promise<void>;
};

type Api = {
  updateItem(item: FoundryItem, options: { source: string; rules?: string; massApply: boolean }): Promise<unknown>;
  updateScales(item: FoundryItem): Promise<unknown>;
  getMassApplyAutomations(item: FoundryItem): Automation[];
  sortByPriority(list: Automation[]): Automation[];
  getAutomationSources(): string[];
  getSourceName?(source: string): string;
};
const NEEDED = ["updateItem", "updateScales", "getMassApplyAutomations", "sortByPriority", "getAutomationSources"];

const NAMES: Record<string, string> = { "chris-premades": "CPR", "gambits-premades": "Gambit's", "midi-qol": "Midi-QoL" };
const isActive = (id: string) => game.modules.get(id)?.active === true;

function api(): Api | null {
  const { cat } = globalThis as { cat?: unknown };
  const utils = isRec(cat) && isRec(cat.utils) ? cat.utils.automationUtils : null;
  return isRec(utils) && NEEDED.every((k) => typeof utils[k] === "function") ? (utils as unknown as Api) : null;
}

/** Para lo que ya está automatizado: no hace falta permiso, porque no se automatiza nada nuevo. */
export function scaler(): Scaler | null {
  const cat = isActive("cat") ? api() : null;
  return cat && { addScales: async (item) => void (await cat.updateScales(item)) };
}

export function automator(): Automator | Unavailable {
  if (!isActive("cat")) return "missing";
  const cat = api();
  if (!cat) return "version";
  try {
    // Gambit's se registra solo y no sale en los ajustes; los ajustes pueden citar módulos que no están instalados
    if (![...cat.getAutomationSources(), "gambits-premades"].some(isActive)) return "noSources";
    if (game.user.role < Number(game.settings.get("cat", "permissionsAutomation"))) return "permission";
  } catch {
    return "version";
  }
  return {
    list: (item) => {
      try {
        const list: unknown = cat.sortByPriority(cat.getMassApplyAutomations(item));
        return Array.isArray(list) ? (list as Automation[]) : [];
      } catch {
        return [];
      }
    },
    apply: async (item, { source, rules }) => void (await cat.updateItem(item, { source, rules, massApply: true })),
    ...scaler()!,
  };
}

/** El módulo que automatizó un objeto sigue activo: sin él, su marca no hace nada. */
export const isWorking = (source: string): boolean => isActive("cat") && isActive(source);

/**
 * De lo automatizado, cuándo no hay que darle a Automated Animations otro nombre, porque se lanzarían las dos animaciones:
 * - si CAT cede («module»): solo lo hace si Automated Animations tiene una para el nombre que se ve en la ficha;
 * - si manda CAT («cat»), en los efectos (`effect`): CAT solo frena la animación del objeto.
 */
export function defersAnimation(item: { flags?: Rec }, effect: boolean): boolean {
  if (!liveSource(item.flags ?? {})) return false;
  try {
    const priority = game.settings.get("cat", "animationPriority");
    return priority === "module" || (effect && priority === "cat");
  } catch {
    return false;
  }
}

export const sourceLabel = (source: string): string => NAMES[source] ?? api()?.getSourceName?.(source) ?? source;
