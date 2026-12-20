"use client";

import { Info, RotateCw, TriangleAlert } from "lucide-react";
import type { CatalogEntry } from "@/lib/rules/catalog/types";
import type { Ref } from "@/lib/rules/types";
import FeatureRows, { type FeatureRow } from "../FeatureRows";

export type ReviewHp = {
  before: number;
  after: number;
  /** «tirada de 7» o «media de 7», con la Constitución y otros rasgos. */
  origin: string;
  /** Lo que dice la regla de los PG actuales. */
  current: string;
};

/* Revisión completa antes de guardar: nivel, PG máximos y su origen, rasgos nuevos (desplegables) y cada elección del
   nivel, con lo que pasa si luego se quiere deshacer. Debajo, los errores del servidor si los hubo. */
export default function ConfirmStep({ level, classLine, hp, features, rows, errors, conflict }: {
  level: { from: number; to: number };
  /** «Bárbaro 1 → 2» o «Mago 1 (nueva clase)». */
  classLine: string;
  hp: ReviewHp | null;
  features: { rows: FeatureRow[]; entry: (r: Ref) => CatalogEntry | null | undefined };
  /** Las elecciones del nivel (subclase, mejora, dotes, conjuros aprendidos y sustituidos, opciones…). */
  rows: { label: string; value: string }[];
  /** Mensajes de error del servidor (400). */
  errors: string[];
  /** El personaje cambió de nivel en otra pestaña (409). */
  conflict: string | null;
}) {
  const row = "grid gap-1 px-4 py-3 sm:grid-cols-[12rem_1fr] sm:gap-4";
  return (
    <div className="space-y-6">
      <dl className="divide-y divide-line rounded-xl border border-line bg-surface/40">
        <div className={row}>
          <dt className="text-sm font-bold text-fg">Nivel</dt>
          <dd className="text-sm text-fg">{level.from} → {level.to} <span className="text-muted">· {classLine}</span></dd>
        </div>
        <div className={row}>
          <dt className="text-sm font-bold text-fg">PG máximos</dt>
          <dd className="space-y-1 text-sm">
            {hp ? (
              <>
                <p className="text-fg">{hp.before} → {hp.after} <span className="text-muted">(+{hp.after - hp.before}: {hp.origin})</span></p>
                <p className="text-muted">{hp.current}</p>
              </>
            ) : <p className="text-muted">—</p>}
          </dd>
        </div>
        {rows.map((r, i) => (
          <div key={`${r.label}-${i}`} className={row}>
            <dt className="text-sm font-bold text-fg">{r.label}</dt>
            <dd className="text-sm text-muted">{r.value || "—"}</dd>
          </div>
        ))}
      </dl>

      <div>
        <h3 className="mb-2 font-heading text-base font-bold text-fg">Rasgos que ganas</h3>
        {features.rows.length ? (
          <FeatureRows rows={features.rows} entry={features.entry} />
        ) : (
          <p className="text-sm text-muted">Este nivel no da rasgos de clase nuevos.</p>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-md border border-line bg-surface/40 p-3 text-sm text-fg">
        <Info size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-brand-soft" />
        <span>
          Hasta que confirmes no se guarda nada en la ficha. Después, la subida solo se deshace volviendo al nivel anterior
          desde la ficha («Volver a nivel…»): se quitan sus PG, rasgos y elecciones, y si vuelves a subir, la tirada de PG
          dará el mismo resultado.
        </span>
      </p>

      {conflict && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-brand/50 bg-brand/10 p-3 text-sm">
          <TriangleAlert size={16} aria-hidden="true" className="shrink-0 text-brand-soft" />
          <span className="flex-1">{conflict}</span>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex items-center gap-1 rounded-md border border-line px-3 py-1.5 font-semibold hover:border-brand hover:text-fg"
          >
            <RotateCw size={14} aria-hidden="true" /> Recargar
          </button>
        </div>
      )}
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-xl border border-brand/50 bg-brand/10 p-3 text-sm text-danger">
          {errors.map((e) => <li key={e}>{e}</li>)}
        </ul>
      )}
    </div>
  );
}
