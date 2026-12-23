import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";

export type Crumb = { href?: string; label: string };

/* Migas comunes del compendio: «Sistemas › D&D 5.5 (2024) › Clases › Mago». Las usan los listados (con la cabecera
   PageHeader) y las páginas de detalle, para que todas se orienten igual (auditoría UI/UX 30-11, COMP-04). El último
   elemento es la página actual. */
export function CompendiumCrumbs({ trail }: { trail: Crumb[] }) {
  const items: Crumb[] = [{ href: "/systems", label: "Sistemas" }, ...trail];
  return (
    <nav aria-label="Migas de pan" className="mb-2">
      <ol className="flex min-h-10 flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
        {items.map((c, i) => {
          const last = i === items.length - 1;
          return (
            <li key={`${c.label}-${i}`} className="flex items-center gap-1.5">
              {i > 0 && <ChevronRight size={14} aria-hidden="true" className="text-line-strong" />}
              {c.href && !last ? (
                <Link href={c.href} className="font-semibold text-brand-soft hover:underline">{c.label}</Link>
              ) : (
                <span aria-current={last ? "page" : undefined} className={last ? "text-fg" : "text-muted"}>{c.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

// Cabecera de las páginas de catálogo de un sistema (Especies, Clases, Trasfondos, Dotes): migas, título y una línea
// que presenta la página. Es la cabecera común (PageHeader) con las migas del compendio.
export default function CatalogHeader({ systemHref, systemName, title, subtitle, actions }: {
  systemHref: string;
  systemName: string;
  title: string;
  subtitle: string;
  actions?: ReactNode;
}) {
  return (
    <PageHeader
      title={title}
      description={subtitle}
      actions={actions}
      breadcrumb={<CompendiumCrumbs trail={[{ href: systemHref, label: systemName }, { label: title }]} />}
    />
  );
}
