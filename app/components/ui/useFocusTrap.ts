"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE =
  "button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex='-1'])";

/**
 * Foco atrapado en una ventana modal hecha a mano (las que no usan `ui/Dialog`): Tab y Mayús+Tab dan la vuelta dentro de
 * `ref` y, al cerrarla, el foco vuelve a donde estaba al abrir (si sigue en la página).
 *
 * Se llama antes del efecto que pone el foco inicial dentro de la ventana, para guardar el elemento que la abrió.
 */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    if (!active) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    function onKeyDown(e: KeyboardEvent) {
      const box = ref.current;
      if (e.key !== "Tab" || !box) return;
      const items = [...box.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null || el === document.activeElement);
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const current = document.activeElement;
      // El foco fuera de la ventana (o en su título con tabIndex -1) entra por el principio o por el final
      if (!(current instanceof Node) || !box.contains(current) || !items.includes(current as HTMLElement)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
      } else if (e.shiftKey && current === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && current === last) {
        e.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      if (previous?.isConnected) previous.focus();
    };
  }, [ref, active]);
}
