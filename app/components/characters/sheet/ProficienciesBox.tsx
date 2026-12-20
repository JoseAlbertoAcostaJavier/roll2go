import { proficiencyName, toolName } from "@/lib/rules/dnd2024/sheet/labels";
import MobileCollapse from "./MobileCollapse";
import { fieldBox, sheetSideBox, subLabel, tagChip } from "./statUi";
import type { SheetData } from "./types";

// Competencias e idiomas: armas, armaduras, herramientas e idiomas, cada uno como etiquetas dentro de su recuadro.
// Ids distintos pueden traducirse igual (la misma herramienta de dos libros, «Herramientas de ladrón»): se nombra una vez.
const unique = (names: string[]) => [...new Set(names)];

export default function ProficienciesBox({ d, className = "" }: {
  d: Pick<SheetData, "armor" | "weapons" | "tools" | "languages">; className?: string;
}) {
  const rows = [
    { label: "Armas", values: unique(d.weapons.map(proficiencyName)) },
    { label: "Armaduras", values: unique(d.armor.map(proficiencyName)) },
    { label: "Herramientas", values: unique(d.tools.map(toolName)) },
    { label: "Idiomas", values: unique(d.languages) },
  ];
  return (
    <section className={`${sheetSideBox} ${className}`}>
      <MobileCollapse title="Competencias e idiomas" help="competencias">
        <dl className="space-y-3">
          {rows.map((o) => (
            <div key={o.label}>
              <dt className={subLabel}>{o.label}</dt>
              <dd className={fieldBox}>
                {o.values.length > 0
                  ? o.values.map((v) => <span key={v} className={tagChip}>{v}</span>)
                  : <span className="px-1 text-xs text-muted">—</span>}
              </dd>
            </div>
          ))}
        </dl>
      </MobileCollapse>
    </section>
  );
}
