"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, MessagesSquare, ScrollText, UserPlus, Users } from "lucide-react";

const TABS = [
  { key: "home", label: "Resumen", suffix: "", icon: LayoutDashboard },
  { key: "characters", label: "Personajes", suffix: "/characters", icon: Users },
  { key: "log", label: "Diario", suffix: "/log", icon: ScrollText },
  { key: "forum", label: "Foro", suffix: "/forum", icon: MessagesSquare },
  { key: "members", label: "Participantes", suffix: "/members", icon: UserPlus },
] as const;

/* Pestañas de la campaña. base: dirección de la campaña («/campaigns/6710f3a2…»).
   counts.characters: personajes aprobados; counts.pending: solicitudes por aprobar (solo llega al DM).
   En el móvil se desplazan en horizontal: un degradado avisa de que hay más y la activa se lleva a la vista.
   La pestaña pulsada se marca al momento, sin esperar a que llegue la página. */
export default function CampaignTabs({ base, counts }: { base: string; counts: { characters: number; pending: number } }) {
  const pathname = usePathname() ?? "";
  const nav = useRef<HTMLElement>(null);
  const [clicked, setClicked] = useState<string | null>(null);
  const [edge, setEdge] = useState({ left: false, right: false });

  const activeOf = (suffix: string) => {
    const href = base + suffix;
    return suffix === "" ? pathname === base : pathname === href || pathname.startsWith(href + "/");
  };
  const routeActive = TABS.find((t) => activeOf(t.suffix))?.key ?? null;
  // Al llegar la página, la marca optimista deja de hacer falta
  const [seenPath, setSeenPath] = useState(pathname);
  if (seenPath !== pathname) {
    setSeenPath(pathname);
    setClicked(null);
  }
  const current = clicked ?? routeActive;

  useEffect(() => {
    const el = nav.current;
    if (!el) return;
    const update = () =>
      setEdge({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    el.querySelector<HTMLElement>("[aria-current=page]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    update();
    el.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [pathname]);

  const mask = edge.left && edge.right
    ? "[mask-image:linear-gradient(to_right,transparent,black_2rem,black_calc(100%-2rem),transparent)]"
    : edge.right
      ? "[mask-image:linear-gradient(to_right,black_calc(100%-2.5rem),transparent)]"
      : edge.left
        ? "[mask-image:linear-gradient(to_left,black_calc(100%-2.5rem),transparent)]"
        : "";

  return (
    <nav
      ref={nav}
      aria-label="Secciones de la campaña"
      className={`flex gap-1 overflow-x-auto overflow-y-hidden border-b border-line [scrollbar-width:none] ${mask}`}
    >
      {TABS.map(({ key, label, suffix, icon: Icon }) => {
        const href = base + suffix;
        const active = current === key;
        const count = key === "characters" ? counts.characters : null;
        const pending = key === "characters" ? counts.pending : 0;
        return (
          <Link
            key={key}
            href={href}
            onClick={() => !activeOf(suffix) && setClicked(key)}
            aria-current={routeActive === key ? "page" : undefined}
            className={`-mb-px flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap border-b-[3px] px-3 py-2.5 text-sm font-semibold transition-colors sm:px-4 ${
              active ? "border-brand text-fg" : "border-transparent text-muted hover:text-fg"
            }`}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
            {count !== null && count > 0 && (
              <span className={`text-xs font-bold ${active ? "text-brand-soft" : "text-muted"}`}>{count}</span>
            )}
            {pending > 0 && (
              <span className="rounded-full bg-brand px-1.5 py-px text-[11px] font-bold leading-4 text-white">
                {pending}
                <span className="sr-only"> {pending === 1 ? "por aprobar" : "por aprobar"}</span>
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
