import Link from "next/link";
import { Award, BookOpen, Construction, HeartPulse, Map as MapIcon, ScrollText, Skull, Sparkles, Swords, User, UserPlus, Users, type LucideIcon } from "lucide-react";
import type { QuickLink } from "@/lib/utils/systems";
import { primaryButton } from "@/app/components/ui/formStyles";

const ICONS: Record<string, LucideIcon> = { Award, BookOpen, HeartPulse, Map: MapIcon, ScrollText, Skull, Sparkles, Swords, User, UserPlus, Users };

const rowLink = "flex items-center gap-3 px-5 py-3 text-sm font-semibold text-fg transition-colors hover:bg-surface hover:text-brand-soft";
const groupTitle = "px-5 pb-3 pt-5 font-heading text-sm font-bold text-fg";

function LinkList({ links }: { links: QuickLink[] }) {
  return (
    <ul className="divide-y divide-line border-t border-line">
      {links.map((l) => {
        const Icon = ICONS[l.icon] ?? BookOpen;
        return (
          <li key={l.label}>
            <Link href={l.href!} className={rowLink}>
              <Icon size={16} aria-hidden="true" className="text-brand-soft" />
              <span className="flex-1">{l.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/* Accesos de la página de un sistema en dos bloques (auditoría UI/UX 30-11, COMP-05):
   · «Compendio»: solo lo que ya se puede consultar; lo que falta se resume en una nota en vez de cuatro filas apagadas.
   · «Jugar»: «Crear personaje» como acción principal y, debajo, los personajes y campañas de este sistema. */
export default function QuickLinks({ links }: { links: QuickLink[] }) {
  const compendium = links.filter((l) => l.group === "compendium" && l.href);
  const pending = links.filter((l) => l.group === "compendium" && !l.href).length;
  const play = links.filter((l) => l.group === "play" && l.href);
  const create = play.find((l) => l.icon === "UserPlus");
  const rest = play.filter((l) => l !== create);

  return (
    <div className="space-y-4">
      <nav aria-labelledby="play-links-title" className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <h2 id="play-links-title" className={groupTitle}>Jugar</h2>
        {create && (
          <div className="px-5 pb-4">
            <Link href={create.href!} className={`${primaryButton} w-full justify-center`}>
              <UserPlus size={16} aria-hidden="true" /> {create.label}
            </Link>
          </div>
        )}
        <LinkList links={rest} />
      </nav>

      <nav aria-labelledby="compendium-links-title" className="overflow-hidden rounded-xl border border-line bg-panel shadow-sm">
        <h2 id="compendium-links-title" className={groupTitle}>Compendio</h2>
        <LinkList links={compendium} />
        {pending > 0 && (
          <p className="flex items-center gap-2 border-t border-line px-5 py-3 text-xs text-muted">
            <Construction size={14} aria-hidden="true" /> Más secciones en desarrollo
          </p>
        )}
      </nav>
    </div>
  );
}
