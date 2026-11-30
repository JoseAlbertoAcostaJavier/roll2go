import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import PageHeader from "@/app/components/ui/PageHeader";

// Cabecera de las páginas de catálogo de un sistema (Especies, Clases): miga «Sistema / Reglas», título y una línea que
// presenta la página. Es la cabecera común (PageHeader) con sus migas propias.
export default function CatalogHeader({ systemHref, systemName, title, subtitle }: {
  systemHref: string;
  systemName: string;
  title: string;
  subtitle: string;
}) {
  return (
    <PageHeader
      title={title}
      description={subtitle}
      breadcrumb={
        <nav aria-label="Migas de pan" className="mb-2 flex min-h-10 items-center gap-2 text-sm">
          <Link href={systemHref} className="inline-flex items-center gap-1 font-semibold text-brand-soft hover:underline">
            <ChevronLeft size={16} aria-hidden="true" /> {systemName}
          </Link>
          <span aria-hidden="true" className="text-line-strong">/</span>
          <span className="text-muted">Reglas</span>
        </nav>
      }
    />
  );
}
