"use client";

import { startTransition, useEffect, useOptimistic, useRef, type MouseEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SHEET_TABS, type SheetTab } from "./sheetTabsList";

// Pestañas de la ficha con el estilo de CampaignTabs; la activa va en `?tab=`. `tabs`: las que se muestran. Barra
// fija (`sticky`) al desplazarse; la barra superior de la web no es fija, así que `top-0` (en móvil, bajo la barra de mesa).
// Cada pestaña es una navegación al servidor (Conjuros trae sus listas), así que al pulsar se marca al momento la nueva
// (`useOptimistic`) y la barra lleva `aria-busy` mientras llega: el panel actual se atenúa y una línea indica la carga.
export default function SheetTabs({ base, active, tabs }: { base: string; active: SheetTab; tabs: SheetTab[] }) {
  const router = useRouter();
  const [shown, setShown] = useOptimistic(active);
  const [pending, setPending] = useOptimistic(false);
  const nav = useRef<HTMLElement>(null);
  const first = useRef(true);
  useEffect(() => {
    const bar = nav.current;
    if (!bar) return;
    // La pestaña activa queda a la vista dentro de la barra, que se desplaza en horizontal en móvil
    const link = bar.querySelector<HTMLElement>("[aria-current]");
    if (link) bar.scrollLeft = Math.max(0, link.offsetLeft - (bar.clientWidth - link.offsetWidth) / 2);
    // Al cambiar de pestaña, si el inicio del panel quedó por encima de la pantalla, se vuelve a él
    const panel = bar.parentElement;
    if (!first.current && panel && panel.getBoundingClientRect().top < 0) panel.scrollIntoView({ block: "start" });
    first.current = false;
  }, [active]);

  const go = (e: MouseEvent<HTMLAnchorElement>, id: SheetTab, href: string) => {
    // Abrir en otra pestaña o ventana sigue siendo un enlace normal
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    if (id === shown) return;
    startTransition(() => {
      setShown(id);
      setPending(true);
      router.push(href, { scroll: false });
    });
  };

  return (
    <nav
      ref={nav}
      aria-label="Secciones de la ficha"
      aria-busy={pending || undefined}
      className="sticky top-14 z-30 mb-3 flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line bg-surface [scrollbar-width:none] md:top-0 print:hidden [&::-webkit-scrollbar]:hidden"
    >
      {SHEET_TABS.filter((t) => tabs.includes(t.id)).map(({ id, label }) => {
        const current = id === shown;
        const href = id === "acciones" ? base : `${base}?tab=${id}`;
        return (
          <Link
            key={id}
            href={href}
            scroll={false}
            onClick={(e) => go(e, id, href)}
            aria-current={current ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-[3px] px-3 py-2.5 font-heading text-sm font-bold uppercase transition-colors ${
              current ? `border-brand text-fg ${pending ? "animate-pulse" : ""}` : "border-transparent text-muted hover:text-fg"
            }`}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
