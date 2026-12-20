import { Fragment, type ReactNode } from "react";
import { ChevronsUp } from "lucide-react";
import type { ClassData, Ref } from "@/lib/rules/types";
import { classTableRows } from "@/lib/rules/dnd2024/catalog/classTable";
import ScrollFade from "@/app/components/ui/ScrollFade";

// Las columnas de espacios de conjuro (`slots-1`…`slots-9`) van bajo un mismo encabezado y con el número de nivel como título
const SLOT_COLUMN = /^slots-(\d)$/;

// Tabla de una clase: nivel, bonificador por competencia, rasgos y las columnas propias. Con `currentLevel` resalta esa fila
// (subida de nivel) y atenúa las anteriores; con `renderFeature`, cada rasgo se pinta a medida (enlace con su descripción);
// `className` da el tamaño del contenedor.
export default function ClassTable({ data, featureName, renderFeature, currentLevel, className = "max-h-96 text-xs" }: {
  data: ClassData;
  featureName: (ref: Ref) => string;
  renderFeature?: (ref: Ref, level: number) => ReactNode;
  currentLevel?: number;
  className?: string;
}) {
  const columns = data.table?.columns ?? [];
  const slots = columns.filter((c) => c.id && SLOT_COLUMN.test(c.id)).length;
  const label = (c: (typeof columns)[number]) => (c.id && SLOT_COLUMN.exec(c.id)?.[1]) ?? c.label;
  const featuresAt = (level: number) => data.features.filter((f) => f.level === level);
  return (
    <ScrollFade data-class-table className={`overflow-auto rounded-md border border-line ${className}`}>
      <table className="w-full text-left">
        <thead className="sticky top-0 z-10 bg-panel text-muted">
          {slots > 0 && (
            <tr>
              <td colSpan={3 + columns.length - slots} />
              <th scope="colgroup" colSpan={slots} className="border-b border-line px-2 pt-2 pb-1 text-center font-semibold">Espacios de conjuro por nivel</th>
            </tr>
          )}
          <tr>
            <th scope="col" className="px-2 py-2 font-semibold">Nivel</th>
            <th scope="col" className="px-2 py-2 font-semibold"><abbr title="Bonificador por competencia" className="no-underline">Comp.</abbr></th>
            <th scope="col" className="px-2 py-2 font-semibold">Rasgos de clase</th>
            {columns.map((c) => (
              <th key={c.label} scope="col" title={c.label} className={`px-2 py-2 font-semibold ${SLOT_COLUMN.test(c.id ?? "") ? "text-center" : ""}`}>{label(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {classTableRows(data, featureName).map((r) => {
            const current = r.level === currentLevel;
            const refs = featuresAt(r.level);
            return (
              <tr
                key={r.level}
                aria-current={current ? "true" : undefined}
                className={current ? "bg-brand/15 font-semibold text-fg" : currentLevel && r.level < currentLevel ? "text-muted" : "even:bg-surface/40"}
              >
                <td className="px-2 py-1.5">{r.level}</td>
                <td className="px-2 py-1.5">+{r.proficiency}</td>
                <td className="min-w-40 px-2 py-1.5">
                  {refs.length === 0 ? "—" : refs.map((f, i) => (
                    <Fragment key={f.ref.key}>
                      {i > 0 && ", "}
                      {renderFeature ? renderFeature(f.ref, r.level) : r.features[i]}
                      {r.improved[i] && <ChevronsUp size={13} role="img" aria-label="(mejora)" className="ml-0.5 inline align-[-2px] text-brand-soft" />}
                    </Fragment>
                  ))}
                </td>
                {r.columns.map((v, i) => (
                  <td key={columns[i].label} className={`px-2 py-1.5 ${SLOT_COLUMN.test(columns[i].id ?? "") ? "text-center" : ""}`}>{v}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollFade>
  );
}
