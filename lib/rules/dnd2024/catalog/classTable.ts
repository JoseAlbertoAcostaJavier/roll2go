// Filas de la tabla de una clase (niveles 1 a 20): bonificador por competencia, rasgos que gana y las columnas propias de la
// clase. La usan la subida de nivel y la página de la clase en la sección Sistemas. Módulo puro.
import type { ClassData, Ref } from "@/lib/rules/types";

/** `improved[i]`: el rasgo `features[i]` ya salió en un nivel anterior (Furia, Canalizar divinidad…): es una mejora. */
export type ClassTableRow = { level: number; proficiency: number; features: string[]; improved: boolean[]; columns: string[] };

const MAX_LEVEL = 20;
const EMPTY = "—";
export const proficiencyAt = (level: number) => Math.ceil(level / 4) + 1;

/** Una fila por nivel; `featureName` da el nombre a mostrar de cada rasgo. */
export function classTableRows(data: ClassData, featureName: (ref: Ref) => string): ClassTableRow[] {
  const columns = data.table?.columns ?? [];
  const seen = new Set<string>();
  return Array.from({ length: MAX_LEVEL }, (_, i) => {
    const level = i + 1;
    const features = data.features.filter((f) => f.level === level).map((f) => featureName(f.ref));
    const improved = features.map((n) => seen.has(n));
    features.forEach((n) => seen.add(n));
    return { level, proficiency: proficiencyAt(level), features, improved, columns: columns.map((c) => c.values[i] || EMPTY) };
  });
}
