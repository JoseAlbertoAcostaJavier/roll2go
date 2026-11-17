"use client";

import { ChevronDown } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import { refKey } from "@/lib/rules/dnd2024/sheet/equipmentRefs";
import type { Ref } from "@/lib/rules/types";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import { Description, nameFromKey } from "../creator/ClassFeaturesSection";

export type FeatureRow = {
  ref: Ref;
  /** Paso en el que se elige lo que pide el rasgo (título corto); sin él, el rasgo es automático. */
  choice?: string;
};

const tag = "shrink-0 rounded-full border px-2 py-0.5 text-meta font-medium leading-tight";

/* Rasgos nuevos del nivel: nombre, si son automáticos o piden una elección (y en qué paso) y la descripción completa
   al desplegar. Solo las entradas con traducción (SRD) salen en español; el resto, en inglés y con la etiqueta EN. */
export default function FeatureRows({ rows, entry, firstOpen = false }: {
  rows: FeatureRow[];
  entry: (r: Ref) => CatalogEntry | null | undefined;
  firstOpen?: boolean;
}) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {rows.map((r, i) => {
        const e = entry(r.ref);
        const english = !!e && !e.descriptionEs && !!e.description;
        return (
          <li key={refKey(r.ref)}>
            <details open={firstOpen && i === 0} className="group/feat">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 py-3 hover:text-fg [&::-webkit-details-marker]:hidden">
                <ChevronDown size={16} aria-hidden="true" className="shrink-0 text-muted transition-transform group-open/feat:rotate-180" />
                <span className="min-w-0 flex-[1_1_12rem] font-semibold" lang={e && !e.nameEs ? "en" : undefined}>
                  {e ? (e.nameEs ?? e.name) : nameFromKey(r.ref.key)}
                  {english && <UntranslatedTag className="ml-2" />}
                </span>
                {r.choice ? (
                  <span className={`${tag} border-line-strong text-fg`}>Requiere elección · {r.choice}</span>
                ) : (
                  <span className={`${tag} border-line text-muted`}>Automático</span>
                )}
              </summary>
              <div className="pb-4 pl-7" lang={english ? "en" : undefined}>
                <Description entry={e} />
              </div>
            </details>
          </li>
        );
      })}
    </ul>
  );
}
