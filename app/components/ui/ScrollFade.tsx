"use client";

import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";

/** Si el contenedor puede desplazarse más a la izquierda o a la derecha (con 4 px de margen). */
export function useScrollEdges(ref: RefObject<HTMLElement | null>, deps: unknown[] = []) {
  const [edge, setEdge] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    update();
    el.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `deps` vuelve a medir cuando cambia el contenido
  }, [ref, ...deps]);
  return edge;
}

/** Máscara de degradado en el borde por el que queda contenido (Tailwind). */
export function edgeMask(edge: { left: boolean; right: boolean }) {
  if (edge.left && edge.right) return "[mask-image:linear-gradient(to_right,transparent,black_2rem,black_calc(100%-2rem),transparent)]";
  if (edge.right) return "[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)]";
  if (edge.left) return "[mask-image:linear-gradient(to_left,black_calc(100%-2.5rem),transparent)]";
  return "";
}

/* Contenedor con desplazamiento horizontal (tablas anchas en el móvil) que avisa de que hay más: el borde por el que
   continúa se funde con un degradado (auditoría UI/UX 30-11, CAMP-08 y tabla del mago). */
export default function ScrollFade({ className = "", children, ...rest }: {
  className?: string;
  children: ReactNode;
} & Record<`data-${string}`, string | boolean | undefined>) {
  const ref = useRef<HTMLDivElement>(null);
  const edge = useScrollEdges(ref);
  return (
    <div ref={ref} className={`${className} ${edgeMask(edge)}`} {...rest}>
      {children}
    </div>
  );
}
