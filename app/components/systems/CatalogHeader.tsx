import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { pageTitle } from "@/app/components/ui/formStyles";

// Cabecera de las páginas de catálogo de un sistema (Especies, Clases): miga «Sistema / Reglas», título y una línea que
// presenta la página
export default function CatalogHeader({ systemHref, systemName, title, subtitle }: {
  systemHref: string;
  systemName: string;
  title: string;
  subtitle: string;
}) {
  return (
    <header className="mb-8">
      <nav aria-label="Migas de pan" className="mb-3 flex items-center gap-2 text-sm">
        <Link href={systemHref} className="inline-flex items-center gap-1 font-semibold text-brand-soft hover:underline">
          <ChevronLeft size={16} aria-hidden="true" /> {systemName}
        </Link>
        <span aria-hidden="true" className="text-line-strong">/</span>
        <span className="text-muted">Reglas</span>
      </nav>
      <h1 className={`${pageTitle} sm:text-4xl`}>{title}</h1>
      <span aria-hidden="true" className="mt-3 block h-0.5 w-12 rounded-full bg-brand" />
      <p className="mt-3 max-w-prose text-pretty text-base text-muted">{subtitle}</p>
    </header>
  );
}
