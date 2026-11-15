import Link from "next/link";
import { Award, BookOpen, HeartPulse, Map as MapIcon, ScrollText, Skull, Sparkles, Swords, User, UserPlus, Users, type LucideIcon } from "lucide-react";
import type { QuickLink } from "@/lib/utils/systems";

const ICONS: Record<string, LucideIcon> = { Award, BookOpen, HeartPulse, Map: MapIcon, ScrollText, Skull, Sparkles, Swords, User, UserPlus, Users };

// Menú de accesos rápidos de la página de un sistema: los construidos enlazan y los demás salen como «Próximamente»
export default function QuickLinks({ links }: { links: QuickLink[] }) {
  return (
    <nav aria-labelledby="quick-links-title" className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
      <h2 id="quick-links-title" className="px-5 pb-3 pt-5 font-heading text-sm font-bold uppercase tracking-wide text-white">Accesos rápidos</h2>
      <ul className="divide-y divide-line border-t border-line">
        {links.map((l) => {
          const Icon = ICONS[l.icon] ?? BookOpen;
          const body = (
            <>
              <Icon size={16} aria-hidden="true" className={l.href ? "text-brand-soft" : "text-muted"} />
              <span className="flex-1">{l.label}</span>
              {!l.href && <span className="rounded-full border border-line px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-muted">Próximamente</span>}
            </>
          );
          return (
            <li key={l.label}>
              {l.href ? (
                <Link href={l.href} className="flex items-center gap-3 px-5 py-3 text-sm font-semibold text-fg transition-colors hover:bg-surface hover:text-brand-soft">{body}</Link>
              ) : (
                <span aria-disabled="true" className="flex cursor-default items-center gap-3 px-5 py-3 text-sm text-muted">{body}</span>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
