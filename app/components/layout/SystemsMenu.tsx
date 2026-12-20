"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, Library } from "lucide-react";
import { isSystemAvailable, system } from "@/lib/utils/systems";

const href = (id: string) => `/systems/${encodeURIComponent(id)}`;
// Los disponibles primero (antes el único jugable salía detrás de Pathfinder 2, «En desarrollo»)
const ordered = [...system].sort((a, b) => Number(isSystemAvailable(b)) - Number(isSystemAvailable(a)));

// Logotipo o título de un sistema, con su edición y, si no se puede usar aún, «En desarrollo»
function SystemLabel({ s }: { s: (typeof system)[number] }) {
  return (
    <span className="min-w-0">
      <span className="block truncate text-sm font-bold tracking-normal text-fg">{s.name}</span>
      <span className="block text-xs font-normal tracking-normal text-muted">
        {isSystemAvailable(s) ? s.edition : "En desarrollo"}
      </span>
    </span>
  );
}

/* «Sistemas» en la navegación. Escritorio: botón con menú (flechas para moverse, Escape o clic fuera para cerrar, el foco
   vuelve al botón). Móvil (`mobile`): lista plegable dentro del panel lateral. */
export default function SystemsMenu({ mobile = false, onNavigate }: { mobile?: boolean; onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";
  const active = pathname === "/systems" || pathname.startsWith("/systems/");
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const items = () => [...(menu.current?.querySelectorAll<HTMLAnchorElement>("[role=menuitem]") ?? [])];
  const close = (focus = true) => {
    setOpen(false);
    if (focus) button.current?.focus();
  };

  // Al abrir, el foco va al primer sistema; un clic fuera cierra sin mover el foco
  useEffect(() => {
    if (!open) return;
    items()[0]?.focus();
    const onDown = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  function onKeyDown(e: React.KeyboardEvent) {
    const list = items();
    const i = list.indexOf(document.activeElement as HTMLAnchorElement);
    const move = (to: number) => list[(to + list.length) % list.length]?.focus();
    if (e.key === "Escape") { e.preventDefault(); close(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); move(i + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(i - 1); }
    else if (e.key === "Home") { e.preventDefault(); move(0); }
    else if (e.key === "End") { e.preventDefault(); move(list.length - 1); }
    else if (e.key === "Tab") close(false);
  }

  if (mobile) {
    return (
      <details className="group/sys" open={active || undefined}>
        <summary
          className={`flex min-h-12 cursor-pointer list-none items-center gap-3 rounded-md px-4 py-3 text-meta font-bold uppercase tracking-wide transition-colors ${
            active ? "text-fg" : "text-muted hover:text-fg"
          }`}
        >
          <Library size={18} className={active ? "text-brand-soft" : "text-muted"} aria-hidden="true" />
          Sistemas
          <ChevronDown size={16} aria-hidden="true" className="ml-auto transition-transform group-open/sys:rotate-180" />
        </summary>
        <ul className="ml-6 my-2 border-l border-line pl-2">
          {ordered.map((s) => (
            <li key={s.id}>
              <Link
                href={href(s.id)}
                onClick={onNavigate}
                aria-current={pathname.startsWith(href(s.id)) ? "page" : undefined}
                className="flex min-h-11 items-center gap-3 rounded-md px-4 py-2 hover:bg-panel-raised"
              >
                <SystemLabel s={s} />
              </Link>
            </li>
          ))}
        </ul>
      </details>
    );
  }

  return (
    <div className="relative flex items-stretch">
      <button
        ref={button}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls="systems-menu"
        onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); }
        }}
        className="group relative flex items-center whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-soft"
      >
        {/* Mismos colores que los enlaces del menú: `muted` inactivo, `fg` activo o abierto (antes iba en gris claro y
            parecía activo en todas las páginas) */}
        <span
          className={`flex items-center gap-2 px-3 py-4 text-meta font-bold uppercase tracking-wide transition-colors ${
            active || open ? "text-fg" : "text-muted group-hover:text-fg"
          }`}
        >
          <Library size={16} className={`transition-colors ${active ? "text-brand-soft" : "text-muted group-hover:text-fg"}`} aria-hidden="true" />
          Sistemas
          <ChevronDown size={14} aria-hidden="true" className={`transition-transform duration-200 motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
        </span>
        <span
          className={`absolute inset-x-3 bottom-0 h-[3px] origin-center rounded-t-full bg-brand transition-transform duration-300 motion-reduce:transition-none ${active || open ? "scale-x-100" : "scale-x-0 group-hover:scale-x-100 group-focus-visible:scale-x-100"}`}
          aria-hidden="true"
        />
      </button>
      {open && (
        <div
          ref={menu}
          id="systems-menu"
          role="menu"
          aria-label="Sistemas"
          onKeyDown={onKeyDown}
          className="absolute left-0 top-full z-50 mt-2 max-h-[calc(100dvh-5rem)] w-72 origin-top-left animate-pop overflow-y-auto rounded-xl border border-line bg-overlay p-2 shadow-overlay motion-reduce:animate-none"
        >
          {ordered.map((s) => (
            <Link
              key={s.id}
              href={href(s.id)}
              role="menuitem"
              onClick={() => close(false)}
              className="flex items-center gap-3 rounded-md px-3 py-3 outline-none transition-colors hover:bg-surface focus-visible:bg-surface"
            >
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${isSystemAvailable(s) ? "bg-success" : "bg-line-strong"}`} />
              <SystemLabel s={s} />
            </Link>
          ))}
          <Link
            href="/systems"
            role="menuitem"
            onClick={() => close(false)}
            className="mt-2 flex min-h-11 items-center gap-3 border-t border-line px-3 py-3 text-sm font-semibold text-fg outline-none hover:bg-surface focus-visible:bg-surface"
          >
            Todos los sistemas
          </Link>
        </div>
      )}
    </div>
  );
}
