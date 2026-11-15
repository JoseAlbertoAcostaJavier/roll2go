"use client";

import { useId, useState } from "react";
import { createPortal } from "react-dom";
import Bbcode from "@/app/components/ui/Bbcode";
import UntranslatedTag from "@/app/components/ui/UntranslatedTag";
import StatDialog from "@/app/components/characters/sheet/StatDialog";

export type FeatureInfo = { name: string; level: number; summary: string; description: string; translated: boolean };

// Nombre de un rasgo en la tabla de clase: al pasar el ratón o con el foco, su resumen; al pulsarlo, su descripción completa
export default function FeatureLink({ feature }: { feature: FeatureInfo }) {
  const [opener, setOpener] = useState<HTMLElement | null>(null);
  const tip = useId();
  return (
    <span className="group/feat relative inline-block">
      <button
        type="button"
        aria-describedby={feature.summary ? tip : undefined}
        onClick={(e) => setOpener(e.currentTarget)}
        className="text-left font-semibold text-fg underline decoration-line-strong decoration-dotted underline-offset-4 transition-colors hover:text-brand-soft hover:decoration-brand-soft focus-visible:text-brand-soft"
      >
        {feature.name}
      </button>
      {feature.summary && (
        <span
          id={tip}
          role="tooltip"
          className="pointer-events-none invisible absolute bottom-full left-0 z-30 mb-2 w-72 rounded-md border border-line-strong bg-surface p-2.5 text-xs font-normal leading-relaxed text-fg opacity-0 shadow-lg transition-opacity group-hover/feat:visible group-hover/feat:opacity-100 group-focus-within/feat:visible group-focus-within/feat:opacity-100"
        >
          {feature.summary}
        </span>
      )}
      {opener && createPortal(
        <StatDialog title={feature.name} description="" onClose={() => setOpener(null)} opener={opener}>
          <p className="mb-4 text-sm font-semibold uppercase tracking-wide text-muted">
            Nivel {feature.level} {!feature.translated && <UntranslatedTag className="ml-2" />}
          </p>
          {feature.description ? <Bbcode source={feature.description} className="text-sm" /> : <p className="text-sm text-muted">Sin descripción.</p>}
        </StatDialog>,
        document.body,
      )}
    </span>
  );
}
