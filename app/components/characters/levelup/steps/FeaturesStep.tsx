"use client";

import { CircleCheck } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import FeatureRows, { type FeatureRow } from "../FeatureRows";

/* Rasgos nuevos de la clase y de la subclase en este nivel: cada uno con su etiqueta (automático o la elección que
   pide, que va en su propio paso) y la descripción desplegable. */
export default function FeaturesStep({ level, classLevel, className, features, subclass, entry }: {
  /** Nivel total que alcanza. */
  level: number;
  classLevel: number;
  className: string;
  features: FeatureRow[];
  /** Subclase (ya elegida) y sus rasgos de este nivel. */
  subclass: { name: string; features: FeatureRow[] } | null;
  entry: (r: Ref) => CatalogEntry | null | undefined;
}) {
  const all = [...features, ...(subclass?.features ?? [])];
  const automatic = all.every((f) => !f.choice);
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">
        Obtienes o mejoras estos rasgos al alcanzar el nivel {level} ({className} {classLevel}). Despliega cada uno para
        leer qué hace.
      </p>
      {automatic && (
        <p className="flex items-center gap-2 text-sm text-fg">
          <CircleCheck size={16} aria-hidden="true" className="text-success" />
          {all.length ? "Sin elecciones necesarias: estos rasgos se añaden solos." : "Este nivel no da rasgos de clase nuevos."}
        </p>
      )}
      {features.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Rasgos de {className}</h3>
          <FeatureRows rows={features} entry={entry} firstOpen />
        </div>
      )}
      {subclass && subclass.features.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Rasgos de {subclass.name}</h3>
          <FeatureRows rows={subclass.features} entry={entry} />
        </div>
      )}
    </div>
  );
}
