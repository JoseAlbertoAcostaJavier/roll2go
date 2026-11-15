import type { SpellsSummary } from "@/lib/rules/dnd2024/derive";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { SpellOp } from "./spellOps";

/**
 * Lo que una operación de conjuros cambia en pantalla antes de que responda el servidor (preparar o dejar de preparar,
 * gastar o recuperar espacios y usos). Devuelve `null` si la operación no se puede adelantar (copiar al libro, elegir
 * opción…): esas esperan a la respuesta. El servidor sigue siendo la referencia: su resumen sustituye a este al llegar.
 */
export function optimisticSpellOp(state: SpellsSummary, op: SpellOp): SpellsSummary | null {
  switch (op.op) {
    case "prepare":
    case "unprepare": {
      const cls = refKey(op.class);
      const key = refKey(op.ref);
      return {
        ...state,
        blocks: state.blocks.map((b) => {
          if (refKey(b.class) !== cls) return b;
          const without = b.prepared.filter((r) => refKey(r) !== key);
          if (op.op === "unprepare") return { ...b, prepared: without };
          // No se pasa del límite: el servidor lo rechazaría
          return without.length >= b.preparedLimit ? b : { ...b, prepared: [...without, op.ref] };
        }),
      };
    }
    case "slot":
      return { ...state, used: { ...state.used, [op.level]: op.used } };
    case "limited":
      return {
        ...state,
        limitedUsed: { ...state.limitedUsed, [op.key]: op.used },
        blocks: state.blocks.map((b) => (b.limited.some((l) => l.key === op.key)
          ? { ...b, limited: b.limited.map((l) => (l.key === op.key ? { ...l, used: op.used } : l)) }
          : b)),
      };
    default:
      return null;
  }
}
