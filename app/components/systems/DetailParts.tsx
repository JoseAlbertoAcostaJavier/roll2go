import Link from "next/link";
import { ChevronDown, type LucideIcon } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { bareName, refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { LevelFeature } from "@/lib/rules/types";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";

// Piezas comunes de las páginas de detalle de la sección Sistemas (clase, subclase, especie): las pestañas y las filas
// plegables de rasgos u opciones

export type TabDef = { id: string; label: string; icon: LucideIcon };

/** Pestañas por enlace (`?tab=`), sin mover la página. `href` es la dirección de la página (con o sin parámetros). */
export function DetailTabs({ tabs, current, href, label }: { tabs: TabDef[]; current: string; href: string; label: string }) {
  return (
    <nav aria-label={label} className="mt-8 flex flex-wrap gap-1 border-b border-line">
      {tabs.map((t) => (
        <Link
          key={t.id}
          href={`${href}${href.includes("?") ? "&" : "?"}tab=${t.id}`}
          scroll={false}
          aria-current={t.id === current ? "page" : undefined}
          className={`-mb-px flex items-center gap-1.5 rounded-t-md border border-b-0 px-4 py-2 text-sm font-semibold transition-colors ${
            t.id === current ? "border-line border-t-brand-soft bg-panel text-fg" : "border-transparent text-muted hover:bg-panel/50 hover:text-fg"
          }`}
        >
          <t.icon size={15} aria-hidden="true" />
          {t.label}
        </Link>
      ))}
    </nav>
  );
}

// Un rasgo u opción plegable: cerrado muestra el nombre (con «EN» si no hay texto en español), el libro y el nivel si lo
// tiene; abierto, su descripción
export function DetailRow({ name, level, book, text, translated }: { name: string; level?: number; book?: string; text: string; translated: boolean }) {
  return (
    <li>
      <details className="group/row overflow-hidden rounded-lg border border-line bg-surface">
        <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3 hover:bg-panel/50">
          <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="font-heading font-bold text-fg">{name}</span>
            {!translated && <UntranslatedTag />}
            {book && <span className="text-xs text-muted">· {book}</span>}
          </span>
          <span className="flex items-center gap-2 text-sm text-muted">
            {level !== undefined && `Nivel ${level}`}
            <ChevronDown size={16} aria-hidden="true" className="transition-transform group-open/row:rotate-180" />
          </span>
        </summary>
        <div className="border-t border-line px-4 py-3">
          {text ? <Bbcode source={text} className="text-sm" /> : <p className="text-sm text-muted">Sin descripción.</p>}
        </div>
      </details>
    </li>
  );
}

/** Los rasgos de una clase o subclase por nivel, con su texto si está en `byKey`. */
export function FeatureRows({ features, byKey }: { features: LevelFeature[]; byKey: Map<string, CatalogEntry> }) {
  return (
    <ul className="space-y-2">
      {features.map((f) => {
        const e = byKey.get(refKey(f.ref));
        return (
          <DetailRow
            key={refKey(f.ref)}
            name={e ? (e.nameEs ?? e.name) : bareName(f.ref.key)}
            level={f.level}
            text={e ? e.descriptionEs || e.description : ""}
            translated={!e || !!e.descriptionEs}
          />
        );
      })}
    </ul>
  );
}
